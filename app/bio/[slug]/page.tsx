import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink, ArrowUpRight } from "lucide-react";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PublicBioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cleanSlug = String(slug || "").trim().toLowerCase();

  const supabase = createServiceRoleClient();
  const { data: profile } = await supabase
    .from("bio_profiles")
    .select("id, slug, display_name, bio, avatar_url, theme, links, views, is_published")
    .eq("slug", cleanSlug)
    .eq("is_published", true)
    .maybeSingle();

  if (!profile) {
    notFound();
  }

  // Increment view count best-effort
  await supabase
    .from("bio_profiles")
    .update({ views: (profile.views || 0) + 1 })
    .eq("id", profile.id);

  const links = Array.isArray(profile.links) ? profile.links : [];
  const theme = profile.theme || "obsidian";

  const themeClasses =
    theme === "editorial"
      ? {
          bg: "bg-[#fafaf9] text-[#0f0f0e]",
          card: "bg-white border-[#e4e4e0] hover:border-[#fc4c02] text-[#0f0f0e]",
          muted: "text-[#5c5c57]",
          badge: "bg-[#fc4c02]/10 text-[#fc4c02]",
        }
      : theme === "sunset"
      ? {
          bg: "bg-gradient-to-b from-[#1a0f0a] via-[#12100f] to-[#0c0c0b] text-[#f5f5f3]",
          card: "bg-[#1e1714]/90 border-[#fc4c02]/25 hover:border-[#fc4c02] text-[#f5f5f3]",
          muted: "text-[#c4b5ad]",
          badge: "bg-[#fc4c02] text-white",
        }
      : {
          bg: "bg-[#0e0e0d] text-[#f5f5f3]",
          card: "bg-[#171715] border-[#262623] hover:border-[#fc4c02] text-[#f5f5f3]",
          muted: "text-[#9a9a94]",
          badge: "bg-[#fc4c02]/15 text-[#fc4c02]",
        };

  return (
    <div className={`min-h-screen ${themeClasses.bg} px-4 py-12 flex flex-col items-center justify-between`}>
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name}
              className="w-24 h-24 rounded-full object-cover border-2 border-[#fc4c02]"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-[#fc4c02] text-white flex items-center justify-center text-3xl font-headline font-semibold">
              {(profile.display_name || "V").slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-headline font-normal tracking-tight">
              {profile.display_name}
            </h1>
            <p className={`text-xs font-mono mt-0.5 ${themeClasses.muted}`}>@{profile.slug}</p>
          </div>
          {profile.bio && (
            <p className={`text-sm leading-relaxed max-w-xs ${themeClasses.muted}`}>
              {profile.bio}
            </p>
          )}
        </div>

        <div className="space-y-3 pt-2">
          {links.length === 0 ? (
            <div className={`p-5 rounded-2xl border text-center text-xs ${themeClasses.card} ${themeClasses.muted}`}>
              No links added yet.
            </div>
          ) : (
            links.map((item: any, idx: number) => (
              <a
                key={`${item.url}-${idx}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`group flex items-center justify-between gap-3 p-4 rounded-2xl border transition-all hover:scale-[1.01] ${themeClasses.card}`}
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="font-medium text-sm truncate">{item.title}</span>
                  {item.badge && (
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ${themeClasses.badge}`}>
                      {item.badge}
                    </span>
                  )}
                </div>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-[#fc4c02] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            ))
          )}
        </div>
      </div>

      <footer className={`mt-12 text-[11px] font-mono flex items-center gap-1.5 ${themeClasses.muted}`}>
        <span>Powered by</span>
        <Link href="/" className="text-[#fc4c02] hover:underline inline-flex items-center gap-1">
          <span>ViraloKit</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </footer>
    </div>
  );
}
