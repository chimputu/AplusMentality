/**
 * A+ Mentality — Google Forms Automatic Score Sync (Apps Script)
 *
 * ONE script serves ALL published GOOGLE_FORM assessments.
 * Set a 10-minute time-driven trigger pointing to `syncAllForms`.
 *
 * Required Script Properties (Project Settings -> Script Properties):
 *   APP_BASE_URL       e.g. https://aplusmentality.com   (no trailing slash)
 *   WEBHOOK_SECRET     matches GOOGLE_FORMS_WEBHOOK_SECRET in your app env
 *   TOKEN_QUESTION_TITLE  (optional) exact title of the prefilled hidden/short-text
 *                         question, defaults to "Student token"
 *   BATCH_SIZE         (optional) responses per POST request, defaults to 50
 *
 * NEVER hardcode secrets in this file.
 */

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  var baseUrl = (props.getProperty('APP_BASE_URL') || '').replace(/\/+$/, '');
  var secret = props.getProperty('WEBHOOK_SECRET') || '';
  var tokenTitle = props.getProperty('TOKEN_QUESTION_TITLE') || 'Student token';
  var batchSize = parseInt(props.getProperty('BATCH_SIZE') || '50', 10);

  if (!baseUrl || !secret) {
    throw new Error('Missing APP_BASE_URL or WEBHOOK_SECRET in Script Properties.');
  }
  return {
    baseUrl: baseUrl,
    secret: secret,
    tokenTitle: tokenTitle,
    batchSize: isNaN(batchSize) || batchSize < 1 ? 50 : batchSize,
  };
}

function hmacSha256Hex_(payload, secret) {
  var rawBytes = Utilities.computeHmacSha256Signature(
    payload,
    secret,
    Utilities.Charset.UTF_8
  );
  return rawBytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function signedPost_(url, bodyObj, secret) {
  var rawBody = JSON.stringify(bodyObj);
  var signature = hmacSha256Hex_(rawBody, secret);

  var response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: rawBody,
    headers: {
      'x-signature': signature,
    },
    muteHttpExceptions: true,
  });

  var code = response.getResponseCode();
  var text = response.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('HTTP ' + code + ' from ' + url + ': ' + text);
  }
  return JSON.parse(text);
}

/**
 * Compute total possible points across gradable items in a Google Form.
 * Flags whether any item requires manual grading (paragraph, file upload, ungraded short text).
 */
function isManualItemType_(type) {
  return (
    type === FormApp.ItemType.PARAGRAPH_TEXT ||
    type === FormApp.ItemType.FILE_UPLOAD
  );
}

function areManualItemsScored_(formResponse, manualItemIds) {
  if (!manualItemIds || manualItemIds.length === 0) {
    return true;
  }
  var scoredById = {};
  var gradableResponses = formResponse.getGradableItemResponses();
  for (var i = 0; i < gradableResponses.length; i++) {
    var gr = gradableResponses[i];
    var itemId = String(gr.getItem().getId());
    var s = gr.getScore();
    if (typeof s === 'number' && !isNaN(s)) {
      scoredById[itemId] = true;
    }
  }
  for (var j = 0; j < manualItemIds.length; j++) {
    if (!scoredById[manualItemIds[j]]) {
      return false;
    }
  }
  return true;
}

function inspectFormItems_(form) {
  var items = form.getItems();
  var totalPoints = 0;
  var hasManual = false;
  var manualItemIds = [];

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var type = item.getType();

    if (isManualItemType_(type)) {
      hasManual = true;
      manualItemIds.push(String(item.getId()));
    }

    var gradable = asGradableItem_(item, type);
    if (gradable && typeof gradable.getPoints === 'function') {
      totalPoints += gradable.getPoints() || 0;
    }
  }

  return { totalPoints: totalPoints, hasManual: hasManual, manualItemIds: manualItemIds };
}

function asGradableItem_(item, type) {
  switch (type) {
    case FormApp.ItemType.MULTIPLE_CHOICE:
      return item.asMultipleChoiceItem();
    case FormApp.ItemType.CHECKBOX:
      return item.asCheckboxItem();
    case FormApp.ItemType.LIST:
      return item.asListItem();
    case FormApp.ItemType.TEXT:
      return item.asTextItem();
    case FormApp.ItemType.PARAGRAPH_TEXT:
      return item.asParagraphTextItem();
    case FormApp.ItemType.SCALE:
      return item.asScaleItem();
    case FormApp.ItemType.GRID:
      return item.asGridItem();
    case FormApp.ItemType.CHECKBOX_GRID:
      return item.asCheckboxGridItem();
    default:
      return null;
  }
}

function readTokenFromResponse_(formResponse, tokenTitle) {
  var itemResponses = formResponse.getItemResponses();
  var normalizedTarget = tokenTitle.trim().toLowerCase();

  for (var i = 0; i < itemResponses.length; i++) {
    var ir = itemResponses[i];
    var title = (ir.getItem().getTitle() || '').trim().toLowerCase();
    if (title === normalizedTarget) {
      var val = ir.getResponse();
      return typeof val === 'string' ? val.trim() : '';
    }
  }
  return '';
}

function scoreResponse_(formResponse) {
  var gradableResponses = formResponse.getGradableItemResponses();
  var score = 0;
  for (var i = 0; i < gradableResponses.length; i++) {
    var s = gradableResponses[i].getScore();
    if (typeof s === 'number' && !isNaN(s)) {
      score += s;
    }
  }
  return score;
}

function syncSingleForm_(formMeta, cfg) {
  var formId = String(formMeta.formId || '').trim();
  if (/^1FAIpQL/i.test(formId)) {
    throw new Error(
      'Form ID ' + formId + ' is a published responder ID (/d/e/...). Save the Google Form edit URL (/forms/d/<ID>/edit) in the admin screen instead.'
    );
  }
  var form = FormApp.openById(formId);
  var info = inspectFormItems_(form);
  var responses = form.getResponses();

  var results = [];
  for (var i = 0; i < responses.length; i++) {
    var r = responses[i];
    var manualGraded = info.hasManual
      ? areManualItemsScored_(r, info.manualItemIds)
      : true;
    results.push({
      responseId: r.getId(),
      email: (r.getRespondentEmail() || '').trim().toLowerCase(),
      token: readTokenFromResponse_(r, cfg.tokenTitle),
      score: scoreResponse_(r),
      total: info.totalPoints,
      hasManual: info.hasManual,
      manualGraded: manualGraded,
      submittedAt: r.getTimestamp().toISOString(),
    });
  }

  if (results.length === 0) {
    Logger.log('Form %s (%s): 0 responses.', formId, formMeta.title);
    return;
  }

  for (var offset = 0; offset < results.length; offset += cfg.batchSize) {
    var batch = results.slice(offset, offset + cfg.batchSize);
    var res = signedPost_(
      cfg.baseUrl + '/api/integrations/google-forms/results',
      {
        formId: formId,
        sentAt: new Date().toISOString(),
        results: batch,
      },
      cfg.secret
    );
    Logger.log(
      'Form %s batch %s-%s synced: matched=%s provisional=%s unmatched=%s late=%s invalid=%s',
      formId,
      offset,
      offset + batch.length,
      res.matchedCount,
      res.provisionalCount,
      res.unmatchedCount,
      res.lateCount || 0,
      res.invalidScoreCount || 0
    );
  }
}

/**
 * Entry point for the 10-minute time-driven trigger.
 * One failing form does NOT stop the remaining forms.
 */
function syncAllForms() {
  var cfg = getConfig_();
  var formsPayload = signedPost_(
    cfg.baseUrl + '/api/integrations/google-forms/forms',
    { sentAt: new Date().toISOString() },
    cfg.secret
  );

  var forms = formsPayload.forms || [];
  Logger.log('Found %s active Google Form assessments to sync.', forms.length);

  for (var i = 0; i < forms.length; i++) {
    var formMeta = forms[i];
    try {
      syncSingleForm_(formMeta, cfg);
    } catch (err) {
      Logger.log(
        'ERROR syncing form %s (%s): %s',
        formMeta.formId,
        formMeta.title,
        err && err.message ? err.message : String(err)
      );
    }
  }
}
