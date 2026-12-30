'use client';
import { PageHeader } from '@/components/ui/page-shell';

import { useEffect, useState } from 'react';
import {
  Users,
  GraduationCap,
  BookOpen,
  FileCheck,
  Building2,
  UserPlus,
  TrendingUp,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { CHART_AXIS_COLOR, CHART_GRID_COLOR, CHART_SERIES_COLORS } from '@/lib/chart-palette';

interface Stats {
  totalUsers: number;
  usersByRole: { role: string; _count: { role: number } }[];
  totalInstitutions: number;
  totalCourses: number;
  totalEnrollments: number;
  totalAssessments: number;
}

interface ChartDataPoint {
  date: string;
  users?: number;
  enrollments?: number;
}

interface TopCourseData {
  name: string;
  enrollments: number;
}

interface FunnelMetrics {
  signUps: number;
  enrolled: number;
  firstQuizCompleted: number;
  retakes: number;
  tutorRequests: number;
}

const CHART_COLORS = {
  blue: '#3b82f6',
  green: '#22c55e',
  purple: '#a855f7',
  yellow: '#eab308',
  red: '#ef4444',
  indigo: '#6366f1',
  pink: '#ec4899',
  orange: '#f97316',
};

export default function AnalyticsCharts() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentUsers, setRecentUsers] = useState<Array<{
    id: string;
    name?: string | null;
    email: string;
    role: string;
    institution?: { shortName?: string | null } | null;
    createdAt: string | Date;
  }>>([]);
  const [userGrowth, setUserGrowth] = useState<ChartDataPoint[]>([]);
  const [enrollmentActivity, setEnrollmentActivity] = useState<ChartDataPoint[]>([]);
  const [topCourses, setTopCourses] = useState<TopCourseData[]>([]);
  const [funnel, setFunnel] = useState<FunnelMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics')
      .then((res) => res.json())
      .then((data) => {
        setStats(data.stats);
        setRecentUsers(data.recentUsers || []);
        setUserGrowth(data.userGrowth || []);
        setEnrollmentActivity(data.enrollmentActivity || []);
        setTopCourses(data.topCourses || []);
        setFunnel(data.funnel || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const statCards = [
    { label: 'Total Users', value: stats?.totalUsers || 0, icon: Users },
    { label: 'Institutions', value: stats?.totalInstitutions || 0, icon: Building2 },
    { label: 'Courses', value: stats?.totalCourses || 0, icon: BookOpen },
    { label: 'Enrollments', value: stats?.totalEnrollments || 0, icon: GraduationCap },
    { label: 'Assessments', value: stats?.totalAssessments || 0, icon: FileCheck },
    { label: 'New Users (Recent)', value: recentUsers.length, icon: UserPlus },
  ];

  // Role distribution data for PieChart
  const roleDistribution = (stats?.usersByRole || []).map((item) => ({
    name: item.role,
    value: item._count.role,
  }));

  if (loading) {
    return (
      <div className="max-w-wide mx-auto">
        <h1 className="text-2xl font-bold text-foreground mb-6">Analytics</h1>
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-wide mx-auto">
      <PageHeader title={<>Analytics Dashboard</>} description={<>Platform statistics and user activity overview</>} className="mb-6" />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-8">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="bg-card border border-border rounded-xl p-4 sm:p-5 shadow-xs transition-colors hover:border-primary/30"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  {stat.label}
                </p>
                <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1 tabular-nums">
                  {stat.value}
                </p>
              </div>
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <stat.icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Line Chart: User Growth */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            User Growth (7 Days)
          </h2>
          {userGrowth.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={userGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} opacity={0.3} />
                <XAxis
                  dataKey="date"
                  stroke={CHART_AXIS_COLOR}
                  fontSize={12}
                  tickFormatter={(value) => value.slice(5)}
                />
                <YAxis stroke={CHART_AXIS_COLOR} fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: `1px solid ${CHART_GRID_COLOR}`,
                    borderRadius: '8px',
                    color: '#f9fafb',
                  }}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="users"
                  name="New Users"
                  stroke={CHART_COLORS.blue}
                  strokeWidth={2}
                  dot={{ fill: CHART_COLORS.blue, r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-muted-foreground">
              No user growth data available
            </div>
          )}
        </div>

        {/* Bar Chart: Top Courses */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-success" />
            Top Courses by Enrollment
          </h2>
          {topCourses.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topCourses}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} opacity={0.3} />
                <XAxis
                  dataKey="name"
                  stroke={CHART_AXIS_COLOR}
                  fontSize={12}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis stroke={CHART_AXIS_COLOR} fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: `1px solid ${CHART_GRID_COLOR}`,
                    borderRadius: '8px',
                    color: '#f9fafb',
                  }}
                />
                <Legend />
                <Bar dataKey="enrollments" name="Enrollments" radius={[4, 4, 0, 0]}>
                  {topCourses.map((_entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={Object.values(CHART_COLORS)[index % Object.values(CHART_COLORS).length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-muted-foreground">
              No course enrollment data available
            </div>
          )}
        </div>

        {/* Pie Chart: Role Distribution */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <PieChartIcon className="w-5 h-5 text-purple-600" />
            Role Distribution
          </h2>
          {roleDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={roleDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => percent === undefined ? name : `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={90}
                  fill={CHART_SERIES_COLORS[0]}
                  dataKey="value"
                >
                  {roleDistribution.map((_entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={Object.values(CHART_COLORS)[index % Object.values(CHART_COLORS).length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: `1px solid ${CHART_GRID_COLOR}`,
                    borderRadius: '8px',
                    color: '#f9fafb',
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-muted-foreground">
              No role distribution data available
            </div>
          )}
        </div>

        {/* Area Chart: Daily Enrollment Activity */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-orange-600" />
            Daily Enrollment Activity (7 Days)
          </h2>
          {enrollmentActivity.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={enrollmentActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} opacity={0.3} />
                <XAxis
                  dataKey="date"
                  stroke={CHART_AXIS_COLOR}
                  fontSize={12}
                  tickFormatter={(value) => value.slice(5)}
                />
                <YAxis stroke={CHART_AXIS_COLOR} fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: `1px solid ${CHART_GRID_COLOR}`,
                    borderRadius: '8px',
                    color: '#f9fafb',
                  }}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="enrollments"
                  name="Enrollments"
                  stroke={CHART_COLORS.orange}
                  fill={CHART_COLORS.orange}
                  fillOpacity={0.3}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-muted-foreground">
              No enrollment activity data available
            </div>
          )}
        </div>
      </div>

      {/* Users by Role */}
      {stats?.usersByRole && stats.usersByRole.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm mb-8">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Users by Role
          </h2>
          <div className="space-y-3">
            {stats.usersByRole.map(({ role, _count }) => {
              const percentage = stats.totalUsers
                ? Math.round((_count.role / stats.totalUsers) * 100)
                : 0;
              return (
                <div key={role}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-foreground">
                      {role}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {_count.role} ({percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-muted rounded-full h-2.5">
                    <div
                      className="bg-primary h-2.5 rounded-full"
                      style={{ width: `${percentage}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Student Conversion Funnel */}
      {funnel && (
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Student Conversion Funnel
              </h2>
              <p className="text-xs text-muted-foreground">
                Unique students moving from sign-up through enrollment, practice, retakes, and tutoring requests.
              </p>
            </div>
            <TrendingUp className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            {[
              { label: 'Signed up (Students)', count: funnel.signUps },
              { label: 'Enrolled in a course', count: funnel.enrolled },
              { label: 'Completed first assessment', count: funnel.firstQuizCompleted },
              { label: 'Retook an assessment', count: funnel.retakes },
              { label: 'Requested a tutor', count: funnel.tutorRequests },
            ].map((step) => {
              const base = Math.max(funnel.signUps, 1);
              const pct = Math.min(100, Math.round((step.count / base) * 100));
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">{step.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      <span className="font-semibold text-foreground">{step.count}</span>{' '}
                      ({funnel.signUps > 0 ? `${pct}%` : '—'})
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${funnel.signUps > 0 ? pct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Users */}
      {recentUsers.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 sm:p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Recent Users
          </h2>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {recentUsers.map((user) => (
              <div
                key={user.id}
                className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {user.name || '—'}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {user.email}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 text-[11px] font-medium bg-info-bg text-primary rounded-full">
                    {user.role}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="truncate">{user.institution?.shortName || 'No institution'}</span>
                  <span className="shrink-0 tabular-nums">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted dark:bg-input/50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Name
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Email
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Role
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Institution
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Joined
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-gray-700">
                {recentUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="px-4 py-3 text-foreground">
                      {user.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 text-xs font-medium bg-info-bg dark:bg-info-bg text-primary dark:text-primary rounded-full">
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {user.institution?.shortName || '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
