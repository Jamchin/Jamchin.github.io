/* ============================================================================
   YOUR CONTENT CONTROL PANEL
   Save this file, then refresh the browser. No npm / React / build required.
   All paths are relative (no leading /), so GitHub project Pages works too.
   Strings go in quotes. Keep commas BETWEEN objects/properties.
   To add a project or timeline card, copy an entire { ... } block.
   ============================================================================ */
const SITE = {
  // MEDIA: place your files inside assets/, then enter their path below.
  resumeSrc: "assets/Resume(1.2).pdf", // Example: "assets/resume.pdf"
  videoSrc: "assets/ABOUTME.mp4", // Example: "assets/about-video.mp4"
  videoPoster: "assets/ABOUTME-poster.jpg", // Still shown until the video loads; the video's first frame.
  portraitSrc: "assets/WebsitePic.jpg", // Example: "assets/james.jpg"

  // PROJECTS: reorder these blocks to reorder the cards.
  // group controls the homepage filter: personal, professional, school, or club.
  // image is the card photo. url can be a local HTML file or an external link.
  // Blank URL disables navigation. No fake links, popups, or page jumps.
  // accent may be "coral", "blue", "lime", or "amber" (defined in styles.css).
  // id: lowercase letters, numbers and dashes. Views, likes and comments are stored under it,
  // and it's all a card needs to get its counts, a comment preview, and its own comments page
  // (comments.html?project=<id>). Leave id out for a card with none of these.
  projects: [
    {
      id: "planar-manipulator", // Keeps its view count, likes and comments. Don't change it once live.
      title: "Three-Axis Planar Manipulator",
      group: "school",
      category: "SCHOOL · COMPLETED",
      description: "Trajectory planning, motor modeling, and P/PI control for a three-axis pick-and-place arm.",
      image: "assets/planar/pi-control-side.gif",
      imageAlt: "Animated planar manipulator moving a sphere with PI control",
      url: "robotics-final.html",
      accent: "coral",
    },
    {
      id: "hong-mk2",
      title: "HONG MK2",
      group: "personal",
      category: "PERSONAL · IN PROGRESS",
      description: "A robotic arm, built from the joints up.",
      image: "assets/HMK2.png",
      imageAlt: "HONG MK2 robotic arm",
      url: "https://stirring-track-6b6.notion.site/Robotic-arm-39ae22ea196780c29c91f9834e21711a?pvs=143",
      accent: "coral",
    },
    {
      id: "hong-mk1",
      title: "HONG MK1",
      group: "personal",
      category: "PERSONAL · COMPLETED",
      description: "Version 1 of the robotic arm!",
      image: "assets/HMK1.png",
      imageAlt: "HONG MK1 robotic arm",
      url: "https://stirring-track-6b6.notion.site/V1-Robotic-Arm-3c9e22ea196780d38880dfa74419b0a4?pvs=143",
      accent: "lime",
    },
    {
      id: "rube-goldberg",
      title: "Rube Goldberg Machine",
      group: "school",
      category: "TEAM · COMPLETED",
      description: "Building a house with a little bit of chaos.",
      image: "assets/RGM.png",
      imageAlt: "RGM Machine",
      url: "https://sites.google.com/view/rgm-group-h/home?pli=1&authuser=0",
      accent: "blue",
    },
    {
      id: "carnival-crane",
      title: "Carnival Crane",
      group: "school",
      category: "TEAM · COMPLETED",
      description: "From an idea to an interactive game.",
      image: "assets/ClawMachine.png",
      imageAlt: "Carnival crane game",
      url: "https://stirring-track-6b6.notion.site/Claw-Machine-2d5e22ea196780629303ed867653f1d7?pvs=143",
      accent: "amber",
    },
    {
      id: "electric-screwdriver",
      title: "Electric Screwdriver",
      group: "personal",
      category: "PERSONAL · COMPLETED",
      description: "To replace my normal screwdriver.",
      image: "assets/Screwdriver.png",
      imageAlt: "Electric screwdriver",
      url: "https://stirring-track-6b6.notion.site/Electric-Screwdriver-2cee22ea196780238b17d3f0722a6db2?pvs=143",
      accent: "coral",
    },
    // COPY A BLOCK ABOVE HERE to add another card.
  ],

  // TIMELINE: chronological order is the order of these blocks.
  // gap = space AFTER this row, in CSS units (e.g. "3rem", "80px").
  // cards in one row share the SAME date marker; move a card to change grouping.
  // icon = image path; initials = fallback when no image has been supplied.
  // width = CSS grid column width; "1fr" means equal share of available space.
  // offset = vertical position within the row, desktop only ("0rem" by default).
  timeline: [
    {
      date: "2021 — 2025",
      gap: "2rem",
      cards: [
        {
          title: "VEX Robotics",
          subtitle: "High school",
          detail: "2021–2025",
          icon: "",
          initials: "VX",
          accent: "coral",
          width: "1fr",
          offset: "0rem",
        },
      ],
    },
    {
      date: "2025 — 2029",
      gap: "2rem",
      cards: [
        {
          title: "Northeastern University",
          subtitle: "Mechanical Engineering + Computer Science",
          detail: "Expected graduation · May 2029",
          icon: "assets/NUICON.png",
          initials: "N",
          accent: "amber",
          width: "1fr",
          offset: "0rem",
        },
        {
          title: "NUROVER",
          subtitle: "Northeastern University Rover Team",
          detail: "University chapter",
          icon: "",
          initials: "NU",
          accent: "blue",
          width: "1fr",
          offset: "0rem",
        },
        {
          title: "STEP UP STEM Instructor",
          subtitle: "Education Divide Reform ",
          detail: "Summer 2026",
          icon: "",
          initials: "EDR",
          accent: "blue",
          width: "1fr",
          offset: "0rem",
        },
      ],
    },
    {
      date: "2027",
      gap: "0rem",
      cards: [
        {
          title: "Manufacturing Engineer",
          subtitle: "Amphenol PCD",
          detail: "Jan 11 – Jun 11, 2027",
          icon: "assets/AmphenolPCD.png",
          initials: "PCD",
          accent: "blue",
          width: "1fr",
          offset: "0rem",
        },
      ],
    },
  ],

  // CONTACT: enter mailto:you@example.com for email, https://... for websites.
  contact: [
    { label: "Email me", url: "mailto:qin.ja@northeastern.edu" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/james-qin-77b70931a/" },
    { label: "GitHub", url: "https://github.com/Jamchin" },
  ],
};
