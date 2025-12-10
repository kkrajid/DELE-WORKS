import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { dashboardService } from '../services/api';
import { 
    Users, Briefcase, CheckSquare, Clock, AlertTriangle, Activity, 
    Calendar, RotateCcw, TrendingUp, Shield, Target, Zap, 
    ArrowRight, Plus, Filter, Search, MoreVertical, BarChart3
} from 'lucide-react';
import { 
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
    BarChart, Bar, PieChart, Pie, Cell, Legend, LineChart, Line
} from 'recharts';

// --- Zoho-Style Components ---

const WidgetCard = ({ title, children, className = "", headerAction, icon: Icon, style = {} }) => {
    // Check if the card has a gradient background (Quick Actions card)
    const hasGradient = style.background && style.background.includes('gradient');
    const headerTextColor = hasGradient ? '#FFFFFF' : '#1A1A1A';
    const headerIconColor = hasGradient ? '#FFFFFF' : '#6B7280';
    const headerBorderColor = hasGradient ? 'rgba(255, 255, 255, 0.2)' : '#E5E7EB';
    
    return (
        <div 
            className={`rounded-xl border transition-all duration-200 ${className}`} 
            style={{ 
                backgroundColor: '#FFFFFF', 
                borderColor: '#E5E7EB',
                boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
                ...style 
            }}
            onMouseEnter={(e) => {
                if (!hasGradient) {
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.08), 0 2px 4px -1px rgba(0, 0, 0, 0.04)';
                }
            }}
            onMouseLeave={(e) => {
                if (!hasGradient) {
                    e.currentTarget.style.boxShadow = '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)';
                }
            }}
        >
            <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: headerBorderColor }}>
                <div className="flex items-center gap-2.5">
                    {Icon && <Icon className="h-4 w-4" style={{ color: headerIconColor }} />}
                    <h3 className="text-sm font-semibold" style={{ color: headerTextColor, letterSpacing: '-0.01em' }}>{title}</h3>
                </div>
                {headerAction && headerAction}
            </div>
            <div className="p-5">
                {children}
            </div>
        </div>
    );
};

const MetricWidget = ({ title, value, icon: Icon, color, trend, trendValue, onClick }) => (
    <div 
        onClick={onClick}
        className="rounded-xl border transition-all duration-200 cursor-pointer"
        style={{ 
            backgroundColor: '#FFFFFF', 
            borderColor: '#E5E7EB',
            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
            padding: '20px'
        }}
        onMouseEnter={(e) => {
            if (onClick) {
                e.currentTarget.style.borderColor = color || '#E42527';
                e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.08), 0 2px 4px -1px rgba(0, 0, 0, 0.04)';
                e.currentTarget.style.transform = 'translateY(-2px)';
            }
        }}
        onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#E5E7EB';
            e.currentTarget.style.boxShadow = '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)';
            e.currentTarget.style.transform = 'translateY(0)';
        }}
    >
        <div className="flex items-start justify-between">
            <div className="flex-1">
                <p className="text-xs font-medium mb-2" style={{ color: '#6B7280', letterSpacing: '0.025em' }}>{title}</p>
                <h3 className="text-3xl font-semibold mb-2" style={{ color: '#1A1A1A', letterSpacing: '-0.02em' }}>{value}</h3>
                {trend && (
                    <div className="flex items-center gap-1 mt-2">
                        <span className="text-xs font-medium" style={{ color: trend === 'up' ? '#10B981' : '#EF4444' }}>
                            {trend === 'up' ? '↑' : '↓'} {trendValue}
                        </span>
                    </div>
                )}
                {!trend && trendValue && (
                    <p className="text-xs mt-1" style={{ color: '#6B7280' }}>{trendValue}</p>
                )}
            </div>
            {Icon && (
                <div className="p-2.5 rounded-lg flex-shrink-0" style={{ backgroundColor: color ? `${color}15` : '#E4252715' }}>
                    <Icon className="w-5 h-5" style={{ color: color || '#E42527' }} />
                </div>
            )}
        </div>
    </div>
);

const RecentItem = ({ icon: Icon, title, subtitle, badge, onClick, time }) => (
    <div 
        onClick={onClick}
        className="flex items-center gap-3 p-3 rounded-lg transition-all duration-200 cursor-pointer group"
        style={{ backgroundColor: '#FFFFFF' }}
        onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#F9FAFB';
            e.currentTarget.style.transform = 'translateX(2px)';
        }}
        onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#FFFFFF';
            e.currentTarget.style.transform = 'translateX(0)';
        }}
    >
        <div className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#F3F4F6' }}>
            {Icon && <Icon className="w-4 h-4" style={{ color: '#6B7280' }} />}
        </div>
        <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate transition-colors" style={{ color: '#1A1A1A' }}>
                {title}
            </p>
            {subtitle && (
                <p className="text-xs truncate mt-0.5" style={{ color: '#6B7280' }}>{subtitle}</p>
            )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
            {badge && (
                <span className="px-2.5 py-1 text-xs font-medium rounded-md" style={{ backgroundColor: '#F3F4F6', color: '#374151' }}>
                    {badge}
                </span>
            )}
            {time && (
                <span className="text-xs" style={{ color: '#9CA3AF' }}>{time}</span>
            )}
            <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: '#6B7280' }} />
        </div>
    </div>
);

const ActivityItem = ({ icon: Icon, title, description, time, user }) => (
    <div 
        className="flex gap-3 p-3 rounded-lg transition-all duration-200"
        style={{ backgroundColor: '#FFFFFF' }}
        onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#F9FAFB';
        }}
        onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#FFFFFF';
        }}
    >
        <div className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: '#F3F4F6' }}>
            {Icon && <Icon className="w-4 h-4" style={{ color: '#6B7280' }} />}
        </div>
        <div className="flex-1 min-w-0">
            <p className="text-sm" style={{ color: '#1A1A1A' }}>
                <span className="font-medium">{user || 'System'}</span> {description}
            </p>
            <p className="text-xs mt-1" style={{ color: '#9CA3AF' }}>{time}</p>
        </div>
    </div>
);

const QuickAction = ({ icon: Icon, label, onClick, color = "red" }) => {
    const colorMap = {
        red: { 
            backgroundColor: '#FEF2F2',
            iconColor: '#DC2626',
            textColor: '#1A1A1A',
            hoverBg: '#DC2626',
            hoverIcon: '#FFFFFF',
            hoverText: '#FFFFFF',
            borderColor: '#E5E7EB'
        },
        yellow: { 
            backgroundColor: '#FFFBEB',
            iconColor: '#F59E0B',
            textColor: '#1A1A1A',
            hoverBg: '#F59E0B',
            hoverIcon: '#FFFFFF',
            hoverText: '#FFFFFF',
            borderColor: '#E5E7EB'
        },
        green: { 
            backgroundColor: '#F0FDF4',
            iconColor: '#10B981',
            textColor: '#1A1A1A',
            hoverBg: '#10B981',
            hoverIcon: '#FFFFFF',
            hoverText: '#FFFFFF',
            borderColor: '#E5E7EB'
        },
        purple: { 
            backgroundColor: '#F5F3FF',
            iconColor: '#8B5CF6',
            textColor: '#1A1A1A',
            hoverBg: '#8B5CF6',
            hoverIcon: '#FFFFFF',
            hoverText: '#FFFFFF',
            borderColor: '#E5E7EB'
        },
    };
    const colors = colorMap[color] || colorMap.red;
    
    return (
        <button
            onClick={onClick}
            className="flex flex-col items-center gap-2.5 p-4 rounded-xl border transition-all duration-200 group"
            style={{ 
                backgroundColor: colors.backgroundColor,
                borderColor: colors.borderColor,
                boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = colors.hoverBg;
                e.currentTarget.style.borderColor = colors.hoverBg;
                e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
                e.currentTarget.style.transform = 'translateY(-2px)';
                const icon = e.currentTarget.querySelector('svg');
                const text = e.currentTarget.querySelector('span');
                if (icon) icon.style.color = colors.hoverIcon;
                if (text) text.style.color = colors.hoverText;
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = colors.backgroundColor;
                e.currentTarget.style.borderColor = colors.borderColor;
                e.currentTarget.style.boxShadow = '0 1px 2px 0 rgba(0, 0, 0, 0.03)';
                e.currentTarget.style.transform = 'translateY(0)';
                const icon = e.currentTarget.querySelector('svg');
                const text = e.currentTarget.querySelector('span');
                if (icon) icon.style.color = colors.iconColor;
                if (text) text.style.color = colors.textColor;
            }}
        >
            <div className="p-2.5 rounded-lg transition-colors" style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }}>
                <Icon className="w-5 h-5" style={{ color: colors.iconColor }} />
            </div>
            <span className="text-xs font-medium" style={{ color: colors.textColor }}>{label}</span>
        </button>
    );
};

// --- Role-Specific Views ---

const SuperAdminView = ({ data, navigate }) => {
    const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];
    
    return (
        <div className="space-y-6">
            {/* Top Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <MetricWidget 
                    title="Total Users" 
                    value={data.total_users || 0} 
                    icon={Users} 
                    color="#E42527"
                    trendValue={`${data.active_users || 0} active`}
                    onClick={() => navigate('/users')}
                />
                <MetricWidget 
                    title="Total Projects" 
                    value={data.total_projects || 0} 
                    icon={Briefcase} 
                    color="#F9B21D"
                    trendValue={`${data.active_projects || 0} active`}
                    onClick={() => navigate('/projects')}
                />
                <MetricWidget 
                    title="Tasks Today" 
                    value={data.tasks_created_today || 0} 
                    icon={CheckSquare} 
                    color="#089949"
                    onClick={() => navigate('/tasks')}
                />
                <MetricWidget 
                    title="Overdue Tasks" 
                    value={data.global_overdue_tasks || 0} 
                    icon={AlertTriangle} 
                    color="#E74C3C"
                    trendValue="Requires attention"
                    onClick={() => navigate('/tasks')}
                />
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left Column - 2/3 width */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Quick Actions */}
                    <WidgetCard 
                        title="Quick Actions" 
                        icon={Zap}
                    >
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            <QuickAction 
                                icon={Users} 
                                label="Add User" 
                                onClick={() => navigate('/users')}
                                color="red"
                            />
                            <QuickAction 
                                icon={Briefcase} 
                                label="New Project" 
                                onClick={() => navigate('/projects')}
                                color="yellow"
                            />
                            <QuickAction 
                                icon={Shield} 
                                label="Security" 
                                onClick={() => navigate('/login-attempts')}
                                color="red"
                            />
                            <QuickAction 
                                icon={BarChart3} 
                                label="Reports" 
                                onClick={() => navigate('/task-reports')}
                                color="green"
                            />
                        </div>
                    </WidgetCard>

                    {/* Task Status Distribution */}
                    <WidgetCard title="Task Status Distribution" icon={BarChart3}>
                        <div style={{ height: 250 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={data.task_status_distribution || []}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={90}
                                        paddingAngle={5}
                                        dataKey="count"
                                        nameKey="status"
                                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                    >
                                        {(data.task_status_distribution || []).map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip 
                                        formatter={(value, name) => [`${value} tasks`, name]}
                                        contentStyle={{ 
                                            backgroundColor: 'white', 
                                            border: '1px solid #E5E7EB',
                                            borderRadius: '8px'
                                        }}
                                    />
                                    <Legend 
                                        formatter={(value) => value}
                                        wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </WidgetCard>

                    {/* Growth Trend */}
                    <WidgetCard title="User Growth Trend (Last 30 Days)" icon={TrendingUp}>
                        <div style={{ height: 250 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={data.growth_trend || []}>
                                    <defs>
                                        <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/>
                                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E7EB" />
                                    <XAxis dataKey="date" tick={{fontSize: 12}} stroke="#6B7280" />
                                    <YAxis stroke="#6B7280" />
                                    <Tooltip 
                                        contentStyle={{ 
                                            backgroundColor: 'white', 
                                            border: '1px solid #E4E7EB',
                                            borderRadius: '8px'
                                        }} 
                                    />
                                    <Area type="monotone" dataKey="count" stroke="#3B82F6" fillOpacity={1} fill="url(#colorGrowth)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </WidgetCard>
                </div>

                {/* Right Column - 1/3 width */}
                <div className="space-y-6">
                    {/* Recent Projects */}
                    <WidgetCard 
                        title="Recent Projects" 
                        icon={Briefcase}
                        headerAction={
                            <button 
                                onClick={() => navigate('/projects')}
                                className="text-xs hover:underline"
                                style={{ color: '#E42527' }}
                            >
                                View all
                            </button>
                        }
                    >
                        <div className="space-y-1">
                            {(data.project_activity || []).slice(0, 5).map((project) => (
                                <RecentItem
                                    key={project.id}
                                    icon={Briefcase}
                                    title={project.name || project.project_name}
                                    subtitle={`${project.task_count || 0} tasks`}
                                    onClick={() => navigate(`/projects/${project.id}/tasks`)}
                                />
                            ))}
                            {(!data.project_activity || data.project_activity.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No recent projects</p>
                            )}
                        </div>
                    </WidgetCard>

                    {/* System Health */}
                    <WidgetCard title="System Health" icon={Activity}>
                        <div className="space-y-3">
                            <div className="flex justify-between items-center p-2 rounded-lg" style={{ backgroundColor: '#D5F4E6' }}>
                                <span className="text-sm" style={{ color: '#212529' }}>Active Sessions</span>
                                <span className="text-lg font-bold" style={{ color: '#089949' }}>{data.active_sessions || 0}</span>
                            </div>
                            <div className="flex justify-between items-center p-2 rounded-lg" style={{ backgroundColor: '#FFE5E5' }}>
                                <span className="text-sm" style={{ color: '#212529' }}>Failed Logins (24h)</span>
                                <span className="text-lg font-bold" style={{ color: '#E74C3C' }}>{data.failed_logins_24h || 0}</span>
                            </div>
                            <div className="flex justify-between items-center p-2 rounded-lg" style={{ backgroundColor: '#D5F4E6' }}>
                                <span className="text-sm" style={{ color: '#212529' }}>System Status</span>
                                <span className="text-sm font-medium" style={{ color: '#089949' }}>● Operational</span>
                            </div>
                        </div>
                    </WidgetCard>

                    {/* Recent Activity */}
                    <WidgetCard title="Recent Activity" icon={Activity}>
                        <div className="space-y-2">
                            {(data.recent_activity || []).slice(0, 5).map((activity, index) => (
                                <ActivityItem
                                    key={index}
                                    icon={Activity}
                                    description={activity.description}
                                    time={activity.time_ago}
                                    user={activity.user_name}
                                />
                            ))}
                            {(!data.recent_activity || data.recent_activity.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No recent activity</p>
                            )}
                        </div>
                    </WidgetCard>
                </div>
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Team Workload */}
                <WidgetCard title="Team Workload" icon={Users}>
                    <div className="space-y-3">
                        {(data.member_workload || []).slice(0, 5).map((member, index) => (
                            <div key={index} className="flex justify-between items-center p-3 rounded-lg" style={{ backgroundColor: '#FAFAFA' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs" style={{ backgroundColor: '#FFE5E5', color: '#E42527' }}>
                                        {member.user_name?.charAt(0).toUpperCase() || 'U'}
                                    </div>
                                    <span className="text-sm font-medium" style={{ color: '#212529' }}>{member.user_name}</span>
                                </div>
                                <span className="text-xs font-bold px-2 py-1 rounded" style={{ color: '#E42527', backgroundColor: '#FFE5E5' }}>
                                    {member.task_count} Tasks
                                </span>
                            </div>
                        ))}
                        {(!data.member_workload || data.member_workload.length === 0) && (
                            <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No workload data</p>
                        )}
                    </div>
                </WidgetCard>

                {/* Recent Login Attempts */}
                <WidgetCard 
                    title="Recent Login Activity" 
                    icon={Shield}
                    headerAction={
                        <button 
                            onClick={() => navigate('/login-attempts')}
                            className="text-xs hover:underline"
                            style={{ color: '#E42527' }}
                        >
                            View all
                        </button>
                    }
                >
                    <div className="space-y-2">
                        {(data.recent_login_attempts || []).slice(0, 5).map((attempt, index) => (
                            <div 
                                key={index} 
                                className="flex items-center justify-between p-2 rounded-lg transition-colors"
                                style={{ backgroundColor: '#FFFFFF' }}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F9B21D'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#FFFFFF'}
                            >
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium truncate" style={{ color: '#212529' }}>
                                        {attempt.user_email || 'Unknown'}
                                    </p>
                                    <p className="text-xs" style={{ color: '#6C757D' }}>{attempt.ip_address}</p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <span 
                                        className="px-2 py-0.5 text-xs font-medium rounded-full"
                                        style={{
                                            backgroundColor: attempt.successful ? '#D5F4E6' : '#FFE5E5',
                                            color: attempt.successful ? '#089949' : '#E74C3C'
                                        }}
                                    >
                                        {attempt.successful ? 'Success' : 'Failed'}
                                    </span>
                                </div>
                            </div>
                        ))}
                        {(!data.recent_login_attempts || data.recent_login_attempts.length === 0) && (
                            <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No login attempts</p>
                        )}
                    </div>
                </WidgetCard>
            </div>
        </div>
    );
};

const AdminView = ({ data, navigate }) => {
    const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444'];
    
    return (
        <div className="space-y-6">
            {/* Top Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <MetricWidget 
                    title="Active Projects" 
                    value={data.active_projects || 0} 
                    icon={Briefcase} 
                    color="#E42527"
                    onClick={() => navigate('/projects')}
                />
                <MetricWidget 
                    title="Team Velocity" 
                    value={data.completed_tasks || 0} 
                    icon={Zap} 
                    color="#089949"
                    trend="up"
                    trendValue="Tasks completed"
                />
                <MetricWidget 
                    title="At Risk Tasks" 
                    value={(data.overdue_tasks || 0) + (data.high_priority_overdue || 0)} 
                    icon={AlertTriangle} 
                    color="#E74C3C"
                    onClick={() => navigate('/tasks')}
                />
                <MetricWidget 
                    title="Team Members" 
                    value={data.total_users || 0} 
                    icon={Users} 
                    color="#F9B21D"
                />
            </div>

            {/* Main Content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left Column */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Velocity Chart */}
                    <WidgetCard title="Team Productivity Velocity" icon={TrendingUp}>
                        <div style={{ height: 250 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.velocity_trend || []}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E7EB" />
                                    <XAxis dataKey="date" tick={{fontSize: 12}} stroke="#6B7280" />
                                    <YAxis stroke="#6B7280" />
                                    <Tooltip 
                                        contentStyle={{ 
                                            backgroundColor: 'white', 
                                            border: '1px solid #E4E7EB',
                                            borderRadius: '8px'
                                        }} 
                                    />
                                    <Bar dataKey="count" fill="#F9B21D" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </WidgetCard>

                    {/* Projects at Risk */}
                    <WidgetCard title="Projects at Risk" icon={AlertTriangle}>
                        <div className="space-y-3">
                            {(data.at_risk_projects || []).length > 0 ? (data.at_risk_projects || []).map((project) => (
                                <div 
                                    key={project.id} 
                                    className="flex items-center justify-between p-4 rounded-lg border transition-colors cursor-pointer"
                                    style={{ 
                                        borderColor: '#E74C3C',
                                        backgroundColor: '#FFE5E5'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#FFD5D5'}
                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#FFE5E5'}
                                    onClick={() => navigate(`/projects/${project.id}/tasks`)}
                                >
                                    <div>
                                        <h4 className="font-semibold" style={{ color: '#E74C3C' }}>{project.name}</h4>
                                        <p className="text-xs mt-1" style={{ color: '#E42527' }}>{project.overdue_count} overdue tasks</p>
                                    </div>
                                    <button className="px-3 py-1.5 text-sm font-medium rounded border transition-colors" style={{ 
                                        backgroundColor: '#FFFFFF',
                                        color: '#E74C3C',
                                        borderColor: '#E74C3C'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = '#E74C3C';
                                        e.currentTarget.style.color = '#FFFFFF';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = '#FFFFFF';
                                        e.currentTarget.style.color = '#E74C3C';
                                    }}
                                    >
                                        View
                                    </button>
                                </div>
                            )) : (
                                <div className="flex flex-col items-center justify-center h-32" style={{ color: '#6C757D' }}>
                                    <CheckSquare className="w-12 h-12 mb-2 opacity-20" />
                                    <p className="text-sm">All projects are on track!</p>
                                </div>
                            )}
                        </div>
                    </WidgetCard>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                    {/* Recent Projects */}
                    <WidgetCard 
                        title="Recent Projects" 
                        icon={Briefcase}
                        headerAction={
                            <button 
                                onClick={() => navigate('/projects')}
                                className="text-xs hover:underline"
                                style={{ color: '#E42527' }}
                            >
                                View all
                            </button>
                        }
                    >
                        <div className="space-y-1">
                            {(data.project_activity || []).slice(0, 5).map((project) => (
                                <RecentItem
                                    key={project.id}
                                    icon={Briefcase}
                                    title={project.name || project.project_name}
                                    subtitle={`${project.task_count || 0} tasks`}
                                    onClick={() => navigate(`/projects/${project.id}/tasks`)}
                                />
                            ))}
                            {(!data.project_activity || data.project_activity.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No recent projects</p>
                            )}
                        </div>
                    </WidgetCard>

                    {/* Team Workload */}
                    <WidgetCard title="Team Workload" icon={Users}>
                        <div className="space-y-3">
                            {(data.member_workload || []).slice(0, 5).map((member, index) => (
                                <div key={index} className="flex justify-between items-center p-3 rounded-lg" style={{ backgroundColor: '#FAFAFA' }}>
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs" style={{ backgroundColor: '#FFE5E5', color: '#E42527' }}>
                                            {member.user_name?.charAt(0).toUpperCase() || 'U'}
                                        </div>
                                        <span className="text-sm font-medium" style={{ color: '#212529' }}>{member.user_name}</span>
                                    </div>
                                    <span className="text-xs font-bold px-2 py-1 rounded" style={{ color: '#E42527', backgroundColor: '#FFE5E5' }}>
                                        {member.task_count} Tasks
                                    </span>
                                </div>
                            ))}
                            {(!data.member_workload || data.member_workload.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No workload data</p>
                            )}
                        </div>
                    </WidgetCard>

                    {/* Recent Activity */}
                    <WidgetCard title="Recent Activity" icon={Activity}>
                        <div className="space-y-2">
                            {(data.recent_activity || []).slice(0, 5).map((activity, index) => (
                                <ActivityItem
                                    key={index}
                                    icon={Activity}
                                    description={activity.description}
                                    time={activity.time_ago}
                                    user={activity.user_name}
                                />
                            ))}
                            {(!data.recent_activity || data.recent_activity.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No recent activity</p>
                            )}
                        </div>
                    </WidgetCard>
                </div>
            </div>
        </div>
    );
};

const UserView = ({ data, navigate }) => {
    return (
        <div className="space-y-6">
            {/* Top Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <MetricWidget 
                    title="Due Today" 
                    value={(data.next_deadlines || []).filter(t => {
                        const dueDate = new Date(t.due_date);
                        const today = new Date();
                        return dueDate.toDateString() === today.toDateString();
                    }).length || 0} 
                    icon={Clock} 
                    color="#E42527"
                    onClick={() => navigate('/tasks')}
                />
                <MetricWidget 
                    title="My Pending" 
                    value={(data.total_tasks || 0) - (data.completed_tasks || 0)} 
                    icon={Target} 
                    color="#FFB74D"
                    onClick={() => navigate('/tasks')}
                />
                <MetricWidget 
                    title="Productivity" 
                    value={`${data.productivity_score || 75}%`} 
                    icon={TrendingUp} 
                    color="#089949"
                    trend={data.productivity_score >= 75 ? "up" : "down"}
                    trendValue={data.productivity_score >= 75 ? "Excellent!" : "Keep going!"}
                />
                <MetricWidget 
                    title="Overdue" 
                    value={data.my_overdue_count || 0} 
                    icon={AlertTriangle} 
                    color="#E74C3C"
                    trendValue="Take action!"
                    onClick={() => navigate('/tasks')}
                />
            </div>

            {/* Main Content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left Column */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Completion Trend */}
                    <WidgetCard title="My Completion Trend" icon={TrendingUp}>
                        <div style={{ height: 250 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={data.velocity_trend || []}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E7EB" />
                                    <XAxis dataKey="date" tick={{fontSize: 12}} stroke="#6B7280" />
                                    <YAxis stroke="#6B7280" />
                                    <Tooltip 
                                        contentStyle={{ 
                                            backgroundColor: 'white', 
                                            border: '1px solid #E4E7EB',
                                            borderRadius: '8px'
                                        }} 
                                    />
                                    <Line type="monotone" dataKey="count" stroke="#10B981" strokeWidth={2} dot={{r: 4}} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </WidgetCard>

                    {/* Up Next */}
                    <WidgetCard title="Up Next - Priority Tasks" icon={Target}>
                        <div className="space-y-2">
                            {(data.next_deadlines || []).slice(0, 5).map((task) => (
                                <div 
                                    key={task.id} 
                                    className="group p-3 rounded-lg border transition-all cursor-pointer"
                                    style={{ 
                                        borderColor: '#E0E0E0',
                                        backgroundColor: '#FFFFFF'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.borderColor = '#E42527';
                                        e.currentTarget.style.backgroundColor = '#F9B21D';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.borderColor = '#E0E0E0';
                                        e.currentTarget.style.backgroundColor = '#FFFFFF';
                                    }}
                                    onClick={() => {
                                        if(task.project_id) navigate(`/projects/${task.project_id}/tasks`);
                                    }}
                                >
                                    <div className="flex justify-between items-center mb-2">
                                        <span 
                                            className="text-xs px-2 py-0.5 rounded font-medium"
                                            style={{
                                                backgroundColor: (task.priority === 'High' || task.priority === 3 || task.priority === 4) ? '#FFE5E5' : '#FFF8E1',
                                                color: (task.priority === 'High' || task.priority === 3 || task.priority === 4) ? '#E74C3C' : '#F9B21D'
                                            }}
                                        >
                                            {task.priority || 'Normal'}
                                        </span>
                                        <span className="text-xs flex items-center gap-1" style={{ color: '#6C757D' }}>
                                            <Calendar className="w-3 h-3" />
                                            {new Date(task.due_date).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <h4 className="text-sm font-medium transition-colors" style={{ color: '#212529' }}>
                                        {task.title}
                                    </h4>
                                </div>
                            ))}
                            {(!data.next_deadlines || data.next_deadlines.length === 0) && (
                                <p className="text-sm text-center py-8" style={{ color: '#6C757D' }}>No upcoming deadlines!</p>
                            )}
                        </div>
                    </WidgetCard>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                    {/* My Active Projects */}
                    <WidgetCard 
                        title="My Active Projects" 
                        icon={Briefcase}
                        headerAction={
                            <button 
                                onClick={() => navigate('/projects')}
                                className="text-xs hover:underline"
                                style={{ color: '#E42527' }}
                            >
                                View all
                            </button>
                        }
                    >
                        <div className="space-y-2">
                            {(data.project_activity || []).slice(0, 5).map((project, index) => (
                                <div 
                                    key={index} 
                                    className="flex justify-between items-center p-3 rounded-lg transition-colors cursor-pointer"
                                    style={{ backgroundColor: '#FFFFFF' }}
                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F9B21D'}
                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#FFFFFF'}
                                    onClick={() => navigate(`/projects/${project.id}/tasks`)}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs" style={{ backgroundColor: '#D5F4E6', color: '#089949' }}>
                                            {(project.name || project.project_name)?.charAt(0) || 'P'}
                                        </div>
                                        <span className="font-medium text-sm" style={{ color: '#212529' }}>
                                            {project.name || project.project_name}
                                        </span>
                                    </div>
                                    <span className="px-2 py-1 rounded-md text-xs font-semibold" style={{ backgroundColor: '#FAFAFA', color: '#6C757D' }}>
                                        {project.task_count || 0} tasks
                                    </span>
                                </div>
                            ))}
                            {(!data.project_activity || data.project_activity.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No active projects</p>
                            )}
                        </div>
                    </WidgetCard>

                    {/* Recent Activity */}
                    <WidgetCard title="My Recent Activity" icon={Activity}>
                        <div className="space-y-2">
                            {(data.recent_activity || []).slice(0, 5).map((activity, index) => (
                                <ActivityItem
                                    key={index}
                                    icon={Activity}
                                    description={activity.description}
                                    time={activity.time_ago}
                                    user={activity.user_name}
                                />
                            ))}
                            {(!data.recent_activity || data.recent_activity.length === 0) && (
                                <p className="text-sm text-center py-4" style={{ color: '#6C757D' }}>No recent activity</p>
                            )}
                        </div>
                    </WidgetCard>
                </div>
            </div>
        </div>
    );
};

// --- Main Dashboard Component ---

const DashboardSkeleton = () => (
    <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 h-80 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            <div className="h-80 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
        </div>
    </div>
);

const DashboardPage = () => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    
    const getUserRole = () => {
        try {
            const userString = localStorage.getItem('user');
            if (userString) {
                const user = JSON.parse(userString);
                return user?.role || 'User';
            }
        } catch (error) {
            console.error('Error parsing user data:', error);
        }
        return 'User';
    };
    
    const [userRole, setUserRole] = useState(getUserRole());
    
    const [hasToken, setHasToken] = useState(() => {
        const token = localStorage.getItem('access_token');
        return !!token && token.trim().length > 0;
    });
    
    useEffect(() => {
        const checkToken = () => {
            const token = localStorage.getItem('access_token');
            const tokenExists = !!token && token.trim().length > 0;
            setHasToken(tokenExists);
        };
        
        checkToken();
        const interval = setInterval(checkToken, 1000);
        return () => clearInterval(interval);
    }, []);
    
    const [dateRange, setDateRange] = useState(() => {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - 30);
        return { start_date: start.toISOString().split('T')[0], end_date: end.toISOString().split('T')[0] };
    });

    const { data: dashboardData, isLoading, error, refetch } = useQuery({
        queryKey: ['dashboard', dateRange],
        queryFn: async () => {
            const token = localStorage.getItem('access_token');
            if (!token) {
                throw new Error('No authentication token found. Please login again.');
            }
            
            const cleanToken = token.trim();
            if (!cleanToken) {
                throw new Error('Invalid token. Please login again.');
            }
            
            return dashboardService.getDashboard(dateRange);
        },
        refetchInterval: 30000,
        staleTime: 20000,
        retry: (failureCount, error) => {
            if (error?.response?.status === 401) {
                return false;
            }
            return failureCount < 3;
        },
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
        enabled: hasToken,
    });

    const handleRefresh = () => {
        refetch();
    };

    if (isLoading && !dashboardData) {
        return (
            <div className="p-6">
                <DashboardSkeleton />
            </div>
        );
    }

    if (error && !dashboardData) {
        if (error?.response?.status === 401 || error?.message?.includes('token') || error?.message?.includes('authentication')) {
            localStorage.removeItem("access_token");
            localStorage.removeItem("token_expiry");
            localStorage.removeItem("user");
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
            
            return (
                <div className="p-6">
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 p-6 rounded-lg flex items-center gap-4 border border-yellow-200 dark:border-yellow-900/50">
                        <AlertTriangle className="w-8 h-8" />
                        <div>
                            <h3 className="font-bold">Session Expired</h3>
                            <p>Your session has expired. Redirecting to login...</p>
                        </div>
                    </div>
                </div>
            );
        }
        
        return (
            <div className="p-6">
                <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 p-6 rounded-lg flex items-center gap-4 border border-red-200 dark:border-red-900/50">
                    <AlertTriangle className="w-8 h-8" />
                    <div>
                        <h3 className="font-bold">Failed to load dashboard</h3>
                        <p>{error.message || 'Connection Error. Please ensure backend server is running.'}</p>
                        <button 
                            onClick={handleRefresh}
                            className="mt-2 text-sm font-semibold underline hover:text-red-800 dark:hover:text-red-300"
                        >
                            Try Again
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-full" style={{ backgroundColor: '#F9FAFB' }}>
            <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-3xl font-semibold mb-1" style={{ color: '#1A1A1A', letterSpacing: '-0.02em' }}>Dashboard</h1>
                        <p className="text-sm" style={{ color: '#6B7280' }}>Welcome back! Here's your overview.</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border" style={{ 
                            backgroundColor: '#FFFFFF',
                            borderColor: '#E5E7EB',
                            boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)'
                        }}>
                            <Calendar className="w-4 h-4" style={{ color: '#6B7280' }} />
                            <input 
                                type="date" 
                                className="text-sm border-none focus:ring-0 bg-transparent outline-none w-32"
                                style={{ color: '#1A1A1A' }}
                                value={dateRange.start_date}
                                onChange={(e) => setDateRange(prev => ({ ...prev, start_date: e.target.value }))}
                            />
                            <span className="text-xs" style={{ color: '#9CA3AF' }}>to</span>
                            <input 
                                type="date" 
                                className="text-sm border-none focus:ring-0 bg-transparent outline-none w-32"
                                style={{ color: '#1A1A1A' }}
                                value={dateRange.end_date}
                                onChange={(e) => setDateRange(prev => ({ ...prev, end_date: e.target.value }))}
                            />
                            <Calendar className="w-4 h-4" style={{ color: '#6B7280' }} />
                        </div>
                        <button 
                            onClick={handleRefresh}
                            className={`p-2.5 rounded-xl transition-all duration-200 border ${isLoading ? 'animate-spin' : ''}`}
                            style={{
                                backgroundColor: '#FFFFFF',
                                borderColor: '#E5E7EB',
                                color: '#6B7280',
                                boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = '#F3F4F6';
                                e.currentTarget.style.borderColor = '#D1D5DB';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = '#FFFFFF';
                                e.currentTarget.style.borderColor = '#E5E7EB';
                            }}
                            title="Refresh Data"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Role Specific Content */}
                {dashboardData && (
                    <>
                        {userRole === 'SuperAdmin' && <SuperAdminView data={dashboardData} navigate={navigate} />}
                        {userRole === 'Admin' && <AdminView data={dashboardData} navigate={navigate} />}
                        {userRole === 'User' && <UserView data={dashboardData} navigate={navigate} />}
                    </>
                )}
                
                {!['SuperAdmin', 'Admin', 'User'].includes(userRole) && dashboardData && (
                    <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                        <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white">Unknown User Role</h3>
                        <p className="text-gray-500 dark:text-gray-400">Could not determine dashboard layout for role: {userRole}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DashboardPage;
