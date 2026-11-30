import Link from "next/link";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getAdminPendingCounts } from "@/lib/directory/admin-counts";

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const signedIn = await isAdminAuthenticated();
  const counts = signedIn ? await getAdminPendingCounts() : { changeRequests: 0, pendingUsers: 0 };
  const totalPending = counts.changeRequests + counts.pendingUsers;

  const nav = [
    { href: "/admin", label: "Dashboard", badge: totalPending },
    { href: "/admin/events", label: "Events", badge: 0 },
    { href: "/admin/obituary", label: "Obituaries", badge: 0 },
    { href: "/admin/gallery", label: "Gallery", badge: 0 },
    { href: "/admin/videos", label: "Videos", badge: 0 },
    { href: "/admin/directory", label: "Directory", badge: totalPending },
    { href: "/admin/directory/users", label: "Dir. users", badge: counts.pendingUsers },
    { href: "/admin/directory/requests", label: "Dir. requests", badge: counts.changeRequests },
  ];

  return (
    <div className="min-h-screen bg-[#f7f3ee] text-[#2c1810]">
      <header className="border-b border-maroon/15 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-maroon/70">Karoor Palli</p>
            <h1 className="font-serif text-2xl text-maroon">Parish admin</h1>
          </div>
          {signedIn ? (
            <div className="flex items-center gap-3">
              {totalPending > 0 ? (
                <Link
                  href={
                    counts.changeRequests > 0 ? "/admin/directory/requests" : "/admin/directory/users"
                  }
                  className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-700"
                >
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
                  </span>
                  {totalPending} pending
                </Link>
              ) : null}
              <form action="/api/admin/logout" method="post">
                <button type="submit" className="rounded-full border border-maroon px-4 py-2 text-sm text-maroon">
                  Sign out
                </button>
              </form>
            </div>
          ) : null}
        </div>
        {signedIn ? (
          <nav className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 pb-3">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center rounded-full bg-maroon/5 px-3 py-1.5 text-sm text-maroon hover:bg-maroon hover:text-ivory"
              >
                {item.label}
                <Badge count={item.badge} />
              </Link>
            ))}
          </nav>
        ) : null}
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}
