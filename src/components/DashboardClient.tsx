"use client";

import { useCallback, useEffect, useState } from "react";
import ActivityList from "@/components/ActivityList";
import GamificationPanel from "@/components/GamificationPanel";
import SOSButton from "@/components/SOSButton";
import TrustConnections from "@/components/TrustConnections";
import LocationPanel from "@/components/LocationPanel";
import AssistanceCenter from "@/components/AssistanceCenter";
import CommunityAssistant from "@/components/CommunityAssistant";
import GrownetWorld from "@/components/GrownetWorld";
import AdminAnalyticsPanel from "@/components/AdminAnalyticsPanel";
import NearbyPlacesPanel from "@/components/NearbyPlacesPanel";

type DashboardData = {
  generatedAt: string;
  stats: {
    users: number;
    contacts: number;
    interactions: number;
    feedback: number;
    sos: number;
    seniors: number;
    volunteers: number;
    completed: number;
    appreciation: number;
    openRequests: number;
    completedRequests: number;
    cancelledRequests: number;
  };
  user: {
    id: number;
    name: string;
    role: string;
    city: string;
  };
  volunteer: {
    points: number;
    nextBadgeProgress: number;
    badges: string[];
  };
  recentActivity: {
    title: string;
    time: string;
  }[];
};

export default function DashboardClient() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const loadDashboard = useCallback(async () => {
    const response = await fetch("/api/dashboard", { cache: "no-store" });
    if (response.status === 401) {
      window.location.assign("/login");
      return;
    }
    const dashboardData = (await response.json()) as DashboardData;
    setData(dashboardData);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoading || !data) {
    return (
      <main className="min-h-screen bg-[#fff9f4] px-6 py-28">
        <div className="mx-auto max-w-7xl rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 text-xl font-bold text-[#26303f] shadow-sm">
          Loading GROWNET database...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fff9f4] px-6 py-28">
      <div className="mx-auto max-w-7xl">
        <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
            <p className="text-lg font-semibold text-[#6b6475]">Dashboard</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-4xl font-black text-[#26303f]">
                  Hello, {data.user.name}
                </h1>
                <p className="mt-2 text-xl font-bold text-[#4f6f66]">
                  Role: {data.user.role} | City: {data.user.city}
                </p>
              </div>
              <span className="rounded-full bg-[#dcecff] px-5 py-3 text-lg font-bold text-[#35577f]">
                Live Dataset
              </span>
            </div>
            <p className="mt-7 max-w-2xl text-base leading-6 text-[#5d6473]">Connections and assistance permissions are managed below. Shared connections are voluntary context; they do not establish identity or guarantee safety.</p>
          </div>
          {data.user.role.toLowerCase() === "senior" ? <SOSButton onAlertSent={() => loadDashboard()} /> : null}
        </section>

        <section className="mt-5 grid gap-3 md:grid-cols-5">
          {Object.entries(data.stats).map(([label, value]) => (
            <div
              key={label}
              className="rounded-[8px] border border-[#eadff2] bg-[#f7f0ff] p-4"
            >
              <p className="text-3xl font-black text-[#26303f]">{value}</p>
              <p className="mt-1 text-base font-semibold capitalize text-[#6b6475]">
                {label}
              </p>
            </div>
          ))}
        </section>

        <TrustConnections role={data.user.role} />
        <LocationPanel role={data.user.role} />
        <NearbyPlacesPanel />
        <AssistanceCenter role={data.user.role} userId={data.user.id} />
        <CommunityAssistant />
        {data.user.role === "Admin" ? <AdminAnalyticsPanel /> : null}
        <GrownetWorld stats={{ seniors: data.stats.seniors, volunteers: data.stats.volunteers, completed: data.stats.completedRequests, openRequests: data.stats.openRequests, appreciation: data.stats.appreciation }} />
        {data.user.role === "Volunteer" ? <div className="mt-5"><GamificationPanel stats={data.volunteer} /></div> : null}

        <div className="mt-5">
          <ActivityList items={data.recentActivity} />
        </div>
      </div>
    </main>
  );
}
