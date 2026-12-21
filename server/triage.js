const categories = [
  "Network",
  "Equipment",
  "Account",
  "Facilities",
  "Software",
  "Other",
];
export const priorities = ["Low", "Medium", "High"];
export function suggest(text) {
  const rules = [
    /wi-?fi|internet|network/i,
    /projector|printer|keyboard/i,
    /login|password|access/i,
    /leak|chair|light|fan/i,
    /software|install|app /i,
  ];
  return {
    category: categories[rules.findIndex((r) => r.test(text))] || "Other",
    priority: /urgent|outage|exam|unsafe|blocked/i.test(text)
      ? "High"
      : "Medium",
    source: "Keyword rules",
  };
}
