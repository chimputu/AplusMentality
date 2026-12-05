export function shouldNetworkOnlyMaterialRequest(url: URL): boolean {
  return url.pathname === '/materials'
    || url.pathname.startsWith('/materials/')
    || url.pathname === '/api/materials'
    || url.pathname.startsWith('/api/materials/')
    || url.pathname === '/api/search'
    || url.searchParams.has('X-Amz-Signature');
}