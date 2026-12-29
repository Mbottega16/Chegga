// Chegga Web — Bespoke SVG Vector Icons
//
// Clean, precision-crafted SVG vector icons with consistent 1.75px line-weight,
// smooth curves, and scalable viewBox="0 0 24 24". Replaces generic OS emojis
// with unified, modern studio icons.

export function svgIcon(pathMarkup: string, cls = "svg-icon", size = 16): string {
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathMarkup}</svg>`;
}

// ---- Navigation & Workspace Icons ----
export const iconHome = svgIcon(
  `<path d="M3 10.5L12 3l9 7.5"></path><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"></path>`
);

export const iconStage = svgIcon(
  `<rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18M3 15h18M9 3v18M15 3v18"></path>`
);

export const iconClients = svgIcon(
  `<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4"></path><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8"></path>`
);

export const iconConnect = svgIcon(
  `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>`
);

export const iconGames = svgIcon(
  `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path><path d="M8 7h8M8 11h6"></path>`
);

export const iconToday = svgIcon(
  `<path d="M12 2c1.5 3 4 5 4 9a6 6 0 1 1-12 0c0-4 2.5-6 4-9 1 2 2.5 3 4 3s1.5-1 0-3z"></path>`
);

export const iconProfile = svgIcon(
  `<path d="M18 20V10M12 20V4M6 20v-6"></path>`
);

export const iconLab = svgIcon(
  `<path d="M10 2v7.31L4.2 18.5A2 2 0 0 0 6 21h12a2 2 0 0 0 1.8-2.5L14 9.31V2h-4z"></path><path d="M8.5 2h7M7 16h10"></path>`
);

export const iconTools = svgIcon(
  `<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>`
);

export const iconFeedback = svgIcon(
  `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><path d="M8 10h.01M12 10h.01M16 10h.01"></path>`
);

export const iconGuide = svgIcon(
  `<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path><path d="M6 6h10M6 10h10M6 14h6"></path>`
);

export const iconStorage = svgIcon(
  `<ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>`
);

export const iconCurriculum = svgIcon(
  `<circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon>`
);

export const iconTerminal = svgIcon(
  `<polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line>`
);

export const iconPlay = svgIcon(
  `<polygon points="5 3 19 12 5 21 5 3" fill="currentColor"></polygon>`
);

export const iconPause = svgIcon(
  `<rect x="6" y="4" width="4" height="16" fill="currentColor"></rect><rect x="14" y="4" width="4" height="16" fill="currentColor"></rect>`
);

export const iconMusic = svgIcon(
  `<path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle>`
);

export const iconSkipBack = svgIcon(
  `<polygon points="19 20 9 12 19 4 19 20" fill="currentColor"></polygon><line x1="5" y1="19" x2="5" y2="5"></line>`
);

export const iconStepBack = svgIcon(
  `<polyline points="15 18 9 12 15 6"></polyline>`
);

export const iconStepForward = svgIcon(
  `<polyline points="9 18 15 12 9 6"></polyline>`
);

export const iconSkipForward = svgIcon(
  `<polygon points="5 4 15 12 5 20 5 4" fill="currentColor"></polygon><line x1="19" y1="5" x2="19" y2="19"></line>`
);

export const iconFlip = svgIcon(
  `<path d="M7 16V4m0 0L3 8m4-4l4 4"></path><path d="M17 8v12m0 0l4-4m-4 4l-4-4"></path>`
);

export const iconFlame = svgIcon(
  `<path d="M12 2c1.5 3 4 5 4 9a6 6 0 1 1-12 0c0-4 2.5-6 4-9 1 2 2.5 3 4 3s1.5-1 0-3z"></path>`
);

export const iconLink = svgIcon(
  `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>`
);

export const iconSummary = svgIcon(
  `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="8" y1="13" x2="16" y2="13"></line><line x1="8" y1="17" x2="13" y2="17"></line>`
);

export const iconBookmark = svgIcon(
  `<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>`
);

export const iconAlert = svgIcon(
  `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>`
);

export const iconRadar = svgIcon(
  `<circle cx="12" cy="12" r="9"></circle><path d="M12 3v4M12 17v4M3 12h4M17 12h4"></path><circle cx="12" cy="12" r="2.5"></circle>`
);

export const iconBot = svgIcon(
  `<rect x="4" y="8" width="16" height="12" rx="2"></rect><path d="M2 14h2M20 14h2M9 13v2M15 13v2M12 5v3M9 3h6"></path>`
);

export const iconShare = svgIcon(
  `<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line>`
);

export const iconCopy = svgIcon(
  `<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>`
);

export const iconDownload = svgIcon(
  `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>`
);

export const iconImage = svgIcon(
  `<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline>`
);

export const iconKeyboard = svgIcon(
  `<rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10"></path>`
);

export const iconMoon = svgIcon(
  `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`
);

export const iconSun = svgIcon(
  `<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>`
);

export const iconCube = svgIcon(
  `<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line>`
);

export const iconZap = svgIcon(
  `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>`
);

export const iconTarget = svgIcon(
  `<circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle>`
);

export const iconClose = svgIcon(`<path d="M6 6l12 12M18 6L6 18"></path>`);

export const iconCheck = svgIcon(
  `<polyline points="20 6 9 17 4 12"></polyline>`
);

export const iconArrowRight = svgIcon(
  `<line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline>`
);

// Points down; CSS rotates it to show which way a panel will fold.
export const iconChevron = svgIcon(
  `<polyline points="6 9 12 15 18 9"></polyline>`
);

// ---- Status & Reward Icons (replace emoji, web/DESIGN.md) ----
export const iconAward = svgIcon(`<circle cx="12" cy="9" r="6"></circle><path d="M8.5 13.9 7 22l5-3 5 3-1.5-8.1"></path>`, "svg-icon", 22);
export const iconClock = svgIcon(`<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>`);
export const iconCrown = svgIcon(`<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"></path>`);
export const iconBook = svgIcon(`<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"></path><path d="M4 21a2 2 0 0 1 2-2h13"></path>`);
export const iconPin = svgIcon(`<path d="M12 21s-6-5.5-6-11a6 6 0 1 1 12 0c0 5.5-6 11-6 11z"></path><circle cx="12" cy="10" r="2"></circle>`);
export const iconEye = svgIcon(`<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>`);
export const iconBrain = svgIcon(`<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1z"></path><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"></path>`);
export const iconBurst = svgIcon(`<path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5 19 19M19 5l-3.5 3.5M8.5 15.5 5 19"></path>`);
export const iconSkull = svgIcon(`<path d="M12 3a8 8 0 0 0-5 14.2V20h10v-2.8A8 8 0 0 0 12 3z"></path><circle cx="9" cy="11" r="1.5"></circle><circle cx="15" cy="11" r="1.5"></circle><path d="M10 20v-2M14 20v-2"></path>`);
export const iconCastle = svgIcon(`<path d="M5 21V9h2V5h2v2h2V5h2v2h2V5h2v4h2v12z"></path><path d="M10 21v-4a2 2 0 0 1 4 0v4"></path>`);
export const iconTrap = svgIcon(`<path d="M3 17h18M5 17l2-9M19 17l-2-9M7 8h10"></path><path d="M9 8l1 4M15 8l-1 4"></path>`);
export const iconRuler = svgIcon(`<path d="M3 17 17 3l4 4L7 21z"></path><path d="M7 13l2 2M10 10l2 2M13 7l2 2"></path>`);
export const iconFork = svgIcon(`<path d="M12 21v-7M12 14 6 5M12 14l6-9"></path><path d="M6 5v4M6 5h4M18 5v4M18 5h-4"></path>`);
export const iconSkewer = svgIcon(`<path d="M3 12h18"></path><circle cx="9" cy="12" r="2.5"></circle><circle cx="16" cy="12" r="2.5"></circle>`);
export const iconLock = svgIcon(`<rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V8a4 4 0 0 1 8 0v3"></path>`);
