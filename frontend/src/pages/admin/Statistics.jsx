import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import axiosClient from "../../services/axiosClient";

const COLORS = [
  "#4ade80",
  "#60a5fa",
  "#fbbf24",
  "#f87171",
  "#a78bfa",
  "#34d399",
];

const monthName = (m) =>
  [
    "Th1",
    "Th2",
    "Th3",
    "Th4",
    "Th5",
    "Th6",
    "Th7",
    "Th8",
    "Th9",
    "Th10",
    "Th11",
    "Th12",
  ][parseInt(m) - 1] || m;

const timeLabel = (t) =>
  t === "week" ? "tuần" : t === "month" ? "tháng" : "năm";

const Statistics = () => {
  const [stats, setStats] = useState({});
  const [questionData, setQuestionData] = useState([]);
  const [userData, setUserData] = useState([]);
  const [voteData, setVoteData] = useState([]);
  const [roleData, setRoleData] = useState([]);
  const [topUserData, setTopUserData] = useState([]);
  const [timeType, setTimeType] = useState("week");

  useEffect(() => {
    fetchAll();
  }, [timeType]);

  const fetchAll = async () => {
    const [overview, questions, users, votes, roles, topUsers] =
      await Promise.all([
        axiosClient.get("/statistics"),
        axiosClient.get(`/statistics/questions-by-time?type=${timeType}`),
        axiosClient.get(`/statistics/users-by-time?type=${timeType}`),
        axiosClient.get(`/statistics/votes-by-time?type=${timeType}`),
        axiosClient.get("/statistics/user-role-distribution"),
        axiosClient.get(`/statistics/top-users-by-questions?type=${timeType}`),
      ]);

    const format = (arr) =>
      timeType === "month"
        ? arr.data.map((i) => ({ ...i, _id: monthName(i._id) }))
        : arr.data;

    setStats(overview.data);
    setQuestionData(format(questions));
    setUserData(format(users));
    setVoteData(format(votes));
    setRoleData(roles.data);
    setTopUserData(topUsers.data);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-10">
      {/* Header */}
      <div className="border-b border-gray-700 pb-6">
        <h1 className="text-2xl font-semibold text-gray-100">
          Thống kê hệ thống
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          Tổng quan hoạt động theo {timeLabel(timeType)}
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label="Người dùng" value={stats.totalUsers} />
        <StatCard label="Câu hỏi" value={stats.totalQuestions} />
        <StatCard label="Chờ duyệt" value={stats.pendingQuestions} />
        <StatCard label="Trả lời" value={stats.totalAnswers} />
        <StatCard label="Lượt vote" value={stats.totalVotes} />
      </div>

      {/* Filter */}
      <div className="flex justify-end">
        <select
          value={timeType}
          onChange={(e) => setTimeType(e.target.value)}
          className="bg-gray-800 border border-gray-600 rounded-md px-3 py-2 text-sm text-gray-200"
        >
          <option value="week">Theo tuần</option>
          <option value="month">Theo tháng</option>
          <option value="year">Theo năm</option>
        </select>
      </div>

      {/* Top users */}
      <ChartCard title={`Top người dùng theo ${timeLabel(timeType)}`}>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={topUserData} layout="vertical" margin={{ left: 80 }}>
            <XAxis type="number" />
            <YAxis dataKey="username" type="category" />
            <CartesianGrid strokeDasharray="3 3" />
            <Tooltip />
            <Bar dataKey="count">
              {topUserData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Charts grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ChartCard title={`Người dùng mới theo ${timeLabel(timeType)}`}>
          <LineChartBlock data={userData} color="#4ade80" />
        </ChartCard>

        <ChartCard title={`Câu hỏi theo ${timeLabel(timeType)}`}>
          <LineChartBlock data={questionData} color="#60a5fa" />
        </ChartCard>

        <ChartCard title={`Lượt vote theo ${timeLabel(timeType)}`}>
          <BarChartBlock data={voteData} />
        </ChartCard>

        <ChartCard title="Tỷ lệ vai trò người dùng">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={roleData} dataKey="count" nameKey="_id" label>
                {roleData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};

/* ===== Components ===== */

const StatCard = ({ label, value }) => (
  <div className="bg-white/5 border border-gray-700 rounded-xl p-4 text-center">
    <p className="text-sm text-gray-400">{label}</p>
    <p className="text-2xl font-semibold text-gray-100 mt-1">{value ?? 0}</p>
  </div>
);

const ChartCard = ({ title, children }) => (
  <div className="bg-white/5 border border-gray-700 rounded-2xl p-6">
    <h3 className="text-sm font-semibold text-gray-200 mb-4">{title}</h3>
    {children}
  </div>
);

const LineChartBlock = ({ data, color }) => (
  <ResponsiveContainer width="100%" height={300}>
    <LineChart data={data}>
      <XAxis dataKey="_id" />
      <YAxis />
      <CartesianGrid strokeDasharray="3 3" />
      <Tooltip />
      <Line type="monotone" dataKey="count" stroke={color} strokeWidth={2} />
    </LineChart>
  </ResponsiveContainer>
);

const BarChartBlock = ({ data }) => (
  <ResponsiveContainer width="100%" height={300}>
    <BarChart data={data}>
      <XAxis dataKey="_id" />
      <YAxis />
      <CartesianGrid strokeDasharray="3 3" />
      <Tooltip />
      <Bar dataKey="count">
        {data.map((_, i) => (
          <Cell key={i} fill={COLORS[i % COLORS.length]} />
        ))}
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

export default Statistics;
