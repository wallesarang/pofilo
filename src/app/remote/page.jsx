import Navbar from "@/components/Navbar";
import RemoteView from "@/views/remote";

export const metadata = {
  metadataBase: new URL("https://5araang.in"),
  title: "Free Open-Source Remote Desktop APK & Windows Setup | RemoteConnect",
  description: "Download the RemoteConnect Android client APK and setup the Windows background agent. Fully free, open-source, and MIT-licensed remote desktop with true independent seat mode support.",
  keywords: [
    "free remote desktop", "open source remote desktop", "RemoteConnect APK",
    "remote input injector", "independent seat remote desktop", "background desktop agent",
    "free remote access software", "MIT license remote tool", "R2 APK hosting",
    "virtual display driver remote desktop"
  ],
  alternates: { canonical: "https://5araang.in/remote" },
  openGraph: {
    title: "RemoteConnect — Free Open-Source Remote Desktop Client & Agent",
    description: "Install the RemoteConnect Android client APK and compile your desktop background agent environment configurations securely. 100% free and open source under MIT license.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

export default function Page() {
  return (
    <>
      <Navbar />
      <RemoteView />
    </>
  );
}
