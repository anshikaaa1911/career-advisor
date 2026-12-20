import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dataDir = join(root, "data");

mkdirSync(dataDir, { recursive: true });

const cities = [
  { name: "Delhi", lat: 28.6139, lng: 77.209 },
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Chennai", lat: 13.0827, lng: 80.2707 },
  { name: "Pune", lat: 18.5204, lng: 73.8567 },
];

const roles = ["senior", "volunteer", "family"];
const helpTypes = ["medical", "daily", "emergency", "mobility", "grocery"];

const users = [];
for (let id = 1; id <= 600; id += 1) {
  const role = roles[(id - 1) % roles.length];
  const city = cities[id % cities.length];
  const offset = (id % 37) / 10000;
  users.push({
    user_id: id,
    role,
    age: role === "senior" ? 62 + (id % 28) : 22 + (id % 38),
    city: city.name,
    latitude: Number((city.lat + offset).toFixed(4)),
    longitude: Number((city.lng - offset).toFixed(4)),
    availability: role === "volunteer" ? (id % 5 === 0 ? "no" : "yes") : "NA",
  });
}

const seniors = users.filter((user) => user.role === "senior");
const volunteers = users.filter((user) => user.role === "volunteer");
const families = users.filter((user) => user.role === "family");

const contacts = [];
for (const senior of seniors) {
  const sameCityFamilies = families.filter((user) => user.city === senior.city);
  const sameCityVolunteers = volunteers.filter((user) => user.city === senior.city);
  const trustedContacts = [
    ...sameCityFamilies.slice(0, 3),
    ...sameCityVolunteers.slice(0, 4),
  ];

  for (const contact of trustedContacts) {
    contacts.push({
      user_id: senior.user_id,
      contact_user_id: contact.user_id,
      contact_frequency: 2 + ((senior.user_id + contact.user_id) % 14),
    });
  }
}

const interactions = [];
for (let id = 1; id <= 2400; id += 1) {
  const senior = seniors[id % seniors.length];
  const cityVolunteers = volunteers.filter((user) => user.city === senior.city);
  const volunteer = cityVolunteers[id % cityVolunteers.length] ?? volunteers[id % volunteers.length];
  const hour = 7 + (id % 14);
  const minute = (id * 7) % 60;
  const responseDelay = 3 + (id % 45);
  const completed = id % 11 === 0 ? 0 : 1;

  interactions.push({
    interaction_id: id,
    senior_id: senior.user_id,
    volunteer_id: volunteer.user_id,
    request_time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    response_time: `${String(hour).padStart(2, "0")}:${String((minute + responseDelay) % 60).padStart(2, "0")}`,
    completed,
    help_type: helpTypes[id % helpTypes.length],
  });
}

const feedback = interactions.map((interaction) => {
  const complaint = interaction.completed === 0 || interaction.interaction_id % 29 === 0 ? 1 : 0;
  const rating = complaint ? 2 : 4 + (interaction.interaction_id % 2);

  return {
    interaction_id: interaction.interaction_id,
    rating,
    family_approval: complaint ? 0 : 1,
    bonus_given: rating === 5 ? 1 : 0,
    complaints: complaint,
  };
});

const sos = [];
for (let id = 1; id <= 320; id += 1) {
  const senior = seniors[id % seniors.length];
  sos.push({
    sos_id: id,
    senior_id: senior.user_id,
    time: `${String(id % 24).padStart(2, "0")}:${String((id * 11) % 60).padStart(2, "0")}`,
    location: senior.city,
    response_count: 1 + (id % 5),
    resolved: id % 13 === 0 ? 0 : 1,
  });
}

const database = {
  generatedAt: new Date().toISOString(),
  users,
  contacts,
  interactions,
  feedback,
  sos,
};

function writeCsv(fileName, rows, headers) {
  const lines = [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => row[header]).join(",")),
  ];
  writeFileSync(join(root, fileName), lines.join("\n"), "utf8");
  writeFileSync(join(dataDir, fileName), lines.join("\n"), "utf8");
}

writeCsv("users.csv", users, ["user_id", "role", "age", "city", "latitude", "longitude", "availability"]);
writeCsv("contacts.csv", contacts, ["user_id", "contact_user_id", "contact_frequency"]);
writeCsv("interaction.csv", interactions, [
  "interaction_id",
  "senior_id",
  "volunteer_id",
  "request_time",
  "response_time",
  "completed",
  "help_type",
]);
writeCsv("feedback.csv", feedback, ["interaction_id", "rating", "family_approval", "bonus_given", "complaints"]);
writeCsv("sos.csv", sos, ["sos_id", "senior_id", "time", "location", "response_count", "resolved"]);
writeFileSync(join(dataDir, "grownet-db.json"), JSON.stringify(database, null, 2), "utf8");

console.log("Generated GROWNET dataset");
console.log(`Users: ${users.length}`);
console.log(`Contacts: ${contacts.length}`);
console.log(`Interactions: ${interactions.length}`);
console.log(`Feedback: ${feedback.length}`);
console.log(`SOS alerts: ${sos.length}`);
