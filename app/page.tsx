import { SITE_ORIGIN } from "./content";
import { MotionHome } from "./motion-home";

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "LIUKER",
  url: SITE_ORIGIN,
  jobTitle: "Independent Visual Creator",
  description: "Film, commercial, AI/CGI and motion design portfolio by LIUKER.",
  email: "mailto:541067143@qq.com",
  knowsAbout: ["Brand Film", "Commercial Direction", "AI/CGI", "Motion Design", "3D Animation"],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />
      <MotionHome />
    </>
  );
}
