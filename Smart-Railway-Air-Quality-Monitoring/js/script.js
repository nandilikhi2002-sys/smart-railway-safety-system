const aqiLevels = {
  safe: {
    label: "Good",
    description: "Air quality is stable for normal rail operations.",
    color: "#34d399",
    className: "status-safe"
  },
  warning: {
    label: "Moderate",
    description: "Air quality is elevated and inspection is advised.",
    color: "#ffd166",
    className: "status-warning"
  },
  danger: {
    label: "Unhealthy",
    description: "Immediate attention is required for passengers and staff.",
    color: "#ff6b81",
    className: "status-danger"
  }
};

const safetyData = {
  station: "New Delhi Junction",
  aqi: 62,
  temperature: 32.4,
  humidity: 58,
  co2: 690,
  dust: 37,
  smoke: "Low",
  battery: 86,
  charging: "Charging",
  cameraStatus: "Live Monitoring",
  cameraDetection: "Clear track",
  obstacleDistance: 28,
  obstacleStatus: "Clear Track",
  vibration: "Normal",
  irStatus: "No Person / Animal",
  crackStatus: "No Crack",
  overheat: "Normal",
  trackDamage: "No Damage",
  tamperStatus: "Normal",
  gpsLocation: "28.6139, 77.2090",
  gpsTime: "--",
  trainArrival: "5 min",
  systemStatus: "Safe",
  alertMessage: "No emergency",
  actionMessage: "Monitor",
  riskLevel: "Low",
  lastAction: "Monitor",
  emergencySent: false,
  history: [54, 56, 58, 61, 63, 62, 65]
};

const publicEmergencyData = {
  selectedLocation: "Location not captured",
  selectedTimestamp: "",
  latestReport: null,
  reports: []
};

const blackBoxData = {
  records: [],
  lastStateSignature: ""
};

function formatTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateTime(date = new Date()) {
  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function getAQIStatus(aqi) {
  if (aqi >= 100) return aqiLevels.danger;
  if (aqi >= 60) return aqiLevels.warning;
  return aqiLevels.safe;
}

function getRiskLabel(status) {
  if (status === "Emergency Stop" || status === "Track Damage") return "High";
  if (status === "Suspicious Activity") return "Medium";
  return "Low";
}

function getStatusClass(status) {
  if (status === "Emergency Stop") return aqiLevels.danger.className;
  if (status === "Suspicious Activity") return aqiLevels.warning.className;
  return aqiLevels.safe.className;
}

const decisionRiskStyles = {
  Low: { badgeClass: "decision-badge--low", label: "Low", color: "#34d399" },
  Medium: { badgeClass: "decision-badge--medium", label: "Medium", color: "#ffd166" },
  High: { badgeClass: "decision-badge--high", label: "High", color: "#fb923c" },
  Critical: { badgeClass: "decision-badge--critical", label: "Critical", color: "#ff476a" }
};

function getDecisionSignalSummary() {
  const latestReport = publicEmergencyData.latestReport;
  const aiCameraAlert = safetyData.cameraDetection !== "Clear track" && safetyData.cameraDetection !== "No Person / Animal";
  const hasPublicReport = Boolean(latestReport);
  const hasTrackDamage = safetyData.trackDamage === "Track Damage" || (latestReport && latestReport.type === "Track damage");
  const hasVehicleStuck = latestReport && latestReport.type === "Vehicle stuck on track";
  const hasObstacle = safetyData.obstacleStatus === "Obstacle Detected" || (latestReport && latestReport.type === "Stone/obstacle on track");
  const hasSuspiciousActivity = safetyData.tamperStatus === "Suspicious Activity" || (latestReport && latestReport.type === "Suspicious activity");
  const aqiScore = safetyData.aqi >= 100 ? 3 : safetyData.aqi >= 60 ? 1 : 0;
  const reportScore = latestReport ? (latestReport.risk === "High" ? 4 : 2) : 0;
  const obstacleScore = hasObstacle ? 2 : 0;
  const trackScore = hasTrackDamage ? 5 : 0;
  const vehicleScore = hasVehicleStuck ? 5 : 0;
  const aiScore = aiCameraAlert ? 2 : 0;
  const overheatScore = safetyData.overheat === "Overheating Risk" ? 2 : 0;
  const suspiciousScore = hasSuspiciousActivity ? 1 : 0;

  const score = aqiScore + reportScore + obstacleScore + trackScore + vehicleScore + aiScore + overheatScore + suspiciousScore;

  let risk = "Low";
  if (trackScore || vehicleScore || score >= 7 || (latestReport && latestReport.risk === "High" && hasPublicReport)) {
    risk = "Critical";
  } else if (score >= 4 || hasObstacle || hasSuspiciousActivity) {
    risk = "High";
  } else if (score >= 2 || aiCameraAlert || safetyData.aqi >= 60) {
    risk = "Medium";
  }

  let action = "Monitor only";
  if (risk === "Critical") {
    action = "Emergency stop alert";
  } else if (risk === "High") {
    action = "Train driver slow down";
  } else if (risk === "Medium") {
    action = "Inform nearest station";
  }

  let summary = "All monitored conditions are stable. Continue routine observation.";
  if (risk === "Medium") {
    summary = "A moderate risk condition is active. Station staff should inspect the zone and maintain heightened caution.";
  } else if (risk === "High") {
    summary = "A high-risk condition is developing. Immediate operational caution is required to reduce the chance of a collision or derailment.";
  } else if (risk === "Critical") {
    summary = "A critical safety condition has been detected. Immediate intervention is required to protect passengers, rail staff, and infrastructure.";
  }

  const factors = [
    `AQI: ${safetyData.aqi}`,
    `Track damage: ${safetyData.trackDamage}`,
    `Obstacle status: ${safetyData.obstacleStatus}`,
    `AI camera: ${safetyData.cameraDetection}`,
    `Public report: ${latestReport ? latestReport.type : "No active report"}`
  ];

  return { risk, action, summary, factors, color: decisionRiskStyles[risk].color };
}

function updateDecisionPanel() {
  const badge = document.getElementById("decisionBadge");
  const riskLevel = document.getElementById("decisionRiskLevel");
  const summary = document.getElementById("decisionSummary");
  const action = document.getElementById("decisionAction");
  const guidance = document.getElementById("decisionGuidance");
  const factors = document.getElementById("decisionFactors");

  if (!badge || !riskLevel || !summary || !action || !guidance || !factors) return;

  const decision = getDecisionSignalSummary();
  const style = decisionRiskStyles[decision.risk];

  badge.textContent = style.label;
  badge.className = `decision-badge ${style.badgeClass}`;
  riskLevel.textContent = decision.risk;
  riskLevel.style.color = style.color;
  summary.textContent = decision.summary;
  action.textContent = decision.action;
  action.style.color = style.color;
  guidance.textContent = decision.risk === "Critical"
    ? "Trigger emergency response, notify the station, and prepare the train crew for immediate action."
    : decision.risk === "High"
      ? "Reduce speed, prepare station control support, and inspect the affected zone as soon as possible."
      : decision.risk === "Medium"
        ? "Inform the nearest station and continue close monitoring until the condition clears."
        : "Continuous monitoring is sufficient at the current risk level.";

  factors.innerHTML = decision.factors.map((item) => `<li>${item}</li>`).join("");
}

function randomChoice(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function getReportTypeDetails(reportType) {
  const reportMap = {
    "Track damage": {
      aiStatus: "AI Verified - Real Emergency",
      risk: "High",
      status: "Track damage confirmed",
      nearestStation: "New Delhi Junction",
      trainDriverWarning: "Approaching train driver: slow down, prepare emergency stop, and confirm track clearance."
    },
    "Vehicle stuck on track": {
      aiStatus: "AI Verified - Real Emergency",
      risk: "High",
      status: "Vehicle obstruction confirmed",
      nearestStation: "New Delhi Junction",
      trainDriverWarning: "Approaching train driver: reduce speed, prepare emergency response, and alert the station master."
    },
    "Stone/obstacle on track": {
      aiStatus: "AI Verified - Potential Obstruction",
      risk: "Medium",
      status: "Obstacle detected",
      nearestStation: "Ajmer Junction",
      trainDriverWarning: "Approaching train driver: inspect the obstruction zone and maintain reduced speed."
    },
    "Animal/person on track": {
      aiStatus: "AI Verified - Possible Emergency",
      risk: "Medium",
      status: "Human or animal presence detected",
      nearestStation: "Bhopal Junction",
      trainDriverWarning: "Approaching train driver: remain alert and warn the control room of a possible track intrusion."
    },
    "Suspicious activity": {
      aiStatus: "AI Verified - Suspicious Activity",
      risk: "Medium",
      status: "Suspicious activity flagged",
      nearestStation: "Secunderabad Junction",
      trainDriverWarning: "Approaching train driver: maintain caution and report the area for inspection."
    }
  };

  return reportMap[reportType] || reportMap["Suspicious activity"];
}

function setPublicReportStatus(message, tone = "#34d399") {
  const messageBox = document.getElementById("reportMessage");
  if (!messageBox) return;
  messageBox.textContent = message;
  messageBox.style.color = tone;
}

function setCaptureTimestamp() {
  const timestampEl = document.getElementById("captureTimestamp");
  const date = new Date();
  publicEmergencyData.selectedTimestamp = formatDateTime(date);
  if (timestampEl) timestampEl.textContent = publicEmergencyData.selectedTimestamp;
}

function updatePublicReportStatusSummary(reportType) {
  const statusSummary = document.getElementById("reportStatusSummary");
  if (!statusSummary) return;
  const details = getReportTypeDetails(reportType);
  statusSummary.textContent = `${details.aiStatus} • ${details.status}`;
  statusSummary.style.color = details.risk === "High" ? "#ff6b81" : "#ffd166";
}

function captureLocation() {
  const locationEl = document.getElementById("captureLocation");
  const locationButton = document.getElementById("captureLocationBtn");

  if (!navigator.geolocation) {
    publicEmergencyData.selectedLocation = "Location unavailable in this browser";
    if (locationEl) locationEl.textContent = publicEmergencyData.selectedLocation;
    setPublicReportStatus("Geolocation is not supported in this browser.", "#ffd166");
    return;
  }

  if (locationButton) locationButton.disabled = true;
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      publicEmergencyData.selectedLocation = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      if (locationEl) locationEl.textContent = publicEmergencyData.selectedLocation;
      setPublicReportStatus("GPS location captured successfully.", "#34d399");
      if (locationButton) locationButton.disabled = false;
    },
    () => {
      publicEmergencyData.selectedLocation = "28.6139, 77.2090 (Fallback)";
      if (locationEl) locationEl.textContent = publicEmergencyData.selectedLocation;
      setPublicReportStatus("Geolocation was unavailable, so a fallback location has been applied for the report.", "#ffd166");
      if (locationButton) locationButton.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function renderReportFeed() {
  const feed = document.getElementById("publicReportFeed");
  const latestCard = document.getElementById("latestReportCard");
  if (!feed || !latestCard) return;

  if (!publicEmergencyData.latestReport && publicEmergencyData.reports.length === 0) {
    latestCard.innerHTML = `
      <div class="latest-report-placeholder">
        <p>No public emergency report has been submitted yet.</p>
        <span>Upload a photo, capture GPS, and submit a report to populate the dashboard.</span>
      </div>`;
    feed.innerHTML = `<div class="empty-report-state">No public reports to display yet.</div>`;
    return;
  }

  const latest = publicEmergencyData.latestReport || publicEmergencyData.reports[0];
  latestCard.innerHTML = `
    <div class="latest-report-banner">
      <div class="latest-report-image-wrap">
        <img src="${latest.image}" alt="Latest public emergency report preview" class="latest-report-image" />
      </div>
      <div class="latest-report-details">
        <p class="eyebrow">Latest public report</p>
        <h3>${latest.type}</h3>
        <p>${latest.status}</p>
        <p><strong>Location:</strong> ${latest.location}</p>
        <p><strong>Reported at:</strong> ${latest.timestamp}</p>
        <p><strong>Risk level:</strong> <span class="report-risk ${latest.risk === "High" ? "risk-high" : "risk-medium"}">${latest.risk}</span></p>
      </div>
    </div>`;

  const feedCards = publicEmergencyData.reports.slice(0, 4).map((report) => `
    <article class="report-feed-card">
      <img src="${report.image}" alt="${report.type} preview" class="report-feed-image" />
      <div>
        <p class="eyebrow">${report.type}</p>
        <h3>${report.status}</h3>
        <p><strong>Location:</strong> ${report.location}</p>
        <p><strong>Time:</strong> ${report.timestamp}</p>
        <p><strong>Risk:</strong> ${report.risk}</p>
      </div>
    </article>`).join("");

  feed.innerHTML = feedCards;
}

function setPublicReportAlerts(report) {
  const nearestStationEl = document.getElementById("nearestStationAlert");
  const trainDriverEl = document.getElementById("trainDriverAlert");
  if (nearestStationEl) nearestStationEl.textContent = `Nearest railway station: ${report.nearestStation}. Control room and station staff have been alerted.`;
  if (trainDriverEl) trainDriverEl.textContent = report.trainDriverWarning;
}

function updatePublicReportDashboard() {
  renderReportFeed();
  if (publicEmergencyData.latestReport) {
    setPublicReportAlerts(publicEmergencyData.latestReport);
  }
}

function createIncidentId() {
  const timePart = Date.now().toString(36).toUpperCase();
  return `IR-${timePart.slice(-6)}`;
}

function createSensorSnapshot() {
  return {
    aqi: safetyData.aqi,
    temperature: safetyData.temperature,
    humidity: safetyData.humidity,
    co2: safetyData.co2,
    dust: safetyData.dust,
    smoke: safetyData.smoke,
    vibration: safetyData.vibration,
    obstacleDistance: safetyData.obstacleDistance,
    obstacleStatus: safetyData.obstacleStatus,
    irStatus: safetyData.irStatus,
    crackStatus: safetyData.crackStatus,
    overheat: safetyData.overheat,
    trackDamage: safetyData.trackDamage,
    cameraDetection: safetyData.cameraDetection,
    battery: safetyData.battery,
    charging: safetyData.charging
  };
}

function createEvidenceRecord({ source, photoProof, gpsLocation, timestamp, riskLevel, action, reportType }) {
  const incidentId = createIncidentId();
  const finalRisk = riskLevel || safetyData.riskLevel || getDecisionSignalSummary().risk;
  const finalAction = action || getDecisionSignalSummary().action;
  const driverAlerted = finalAction === "Train driver slow down" || finalAction === "Emergency stop alert";
  return {
    incidentId,
    source,
    photoProof: photoProof || createPlaceholderImage(),
    gpsLocation: gpsLocation || publicEmergencyData.selectedLocation || safetyData.gpsLocation,
    timestamp: timestamp || formatDateTime(),
    sensorValues: createSensorSnapshot(),
    riskLevel: finalRisk,
    driverAlertStatus: driverAlerted ? "Driver Alerted" : "Driver Alert Pending",
    action: finalAction,
    reportType: reportType || (publicEmergencyData.latestReport ? publicEmergencyData.latestReport.type : "System alert"),
    statusSteps: {
      Reported: true,
      Verified: true,
      SentToControlRoom: true,
      DriverAlerted: driverAlerted
    }
  };
}

function saveEvidenceRecord(record) {
  blackBoxData.records.unshift(record);
  if (blackBoxData.records.length > 8) {
    blackBoxData.records.pop();
  }
  renderEvidenceLog();
}

function renderEvidenceLog() {
  const body = document.getElementById("evidenceLogBody");
  const countEl = document.getElementById("evidenceCount");
  const latestRiskEl = document.getElementById("evidenceLatestRisk");
  const driverStatusEl = document.getElementById("evidenceDriverStatus");

  if (!body) return;

  const latest = blackBoxData.records[0];

  if (countEl) countEl.textContent = String(blackBoxData.records.length);
  if (latestRiskEl) latestRiskEl.textContent = latest ? latest.riskLevel : "Low";
  if (driverStatusEl) driverStatusEl.textContent = latest ? latest.driverAlertStatus : "Driver Alert Pending";

  if (blackBoxData.records.length === 0) {
    body.innerHTML = '<tr><td colspan="7" class="evidence-empty">No emergency evidence saved yet. Alerts will appear here automatically when an incident is detected.</td></tr>';
    return;
  }

  body.innerHTML = blackBoxData.records.map((record) => `
    <tr>
      <td class="evidence-row-main">${record.incidentId}</td>
      <td>${record.timestamp}</td>
      <td><span class="report-risk ${record.riskLevel === "High" || record.riskLevel === "Critical" ? "risk-high" : "risk-medium"}">${record.riskLevel}</span></td>
      <td>${record.gpsLocation}</td>
      <td>
        <div class="evidence-status-list">
          ${Object.entries(record.statusSteps).map(([label, complete]) => `<span class="evidence-status-pill ${complete ? "complete" : "pending"}">${label}</span>`).join("")}
        </div>
      </td>
      <td><img src="${record.photoProof}" alt="Emergency proof" class="evidence-photo" /></td>
      <td>
        <div class="evidence-row-main">${record.action}</div>
        <div class="evidence-sensors">AQI ${record.sensorValues.aqi} • ${record.sensorValues.cameraDetection} • ${record.sensorValues.trackDamage}</div>
      </td>
    </tr>`).join("");
}

function downloadEmergencyReport() {
  const latest = blackBoxData.records[0];
  if (!latest) {
    window.alert("No emergency evidence is available yet.");
    return;
  }

  const reportText = [
    `Incident ID: ${latest.incidentId}`,
    `Source: ${latest.source}`,
    `Date and Time: ${latest.timestamp}`,
    `Risk Level: ${latest.riskLevel}`,
    `Recommended Action: ${latest.action}`,
    `GPS Location: ${latest.gpsLocation}`,
    `Driver Alert Status: ${latest.driverAlertStatus}`,
    `Report Type: ${latest.reportType}`,
    "",
    "Sensor Values:",
    `- AQI: ${latest.sensorValues.aqi}`,
    `- Temperature: ${latest.sensorValues.temperature}°C`,
    `- Humidity: ${latest.sensorValues.humidity}%`,
    `- CO2: ${latest.sensorValues.co2} ppm`,
    `- Dust: ${latest.sensorValues.dust} µg/m³`,
    `- Smoke: ${latest.sensorValues.smoke}`,
    `- Vibration: ${latest.sensorValues.vibration}`,
    `- Obstacle Distance: ${latest.sensorValues.obstacleDistance} cm`,
    `- Obstacle Status: ${latest.sensorValues.obstacleStatus}`,
    `- IR Detection: ${latest.sensorValues.irStatus}`,
    `- Crack Sensor: ${latest.sensorValues.crackStatus}`,
    `- Overheat Sensor: ${latest.sensorValues.overheat}`,
    `- Camera Detection: ${latest.sensorValues.cameraDetection}`,
    `- Battery: ${latest.sensorValues.battery}%`,
    `- Charging: ${latest.sensorValues.charging}`
  ].join("\n");

  const blob = new Blob([reportText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${latest.incidentId}-emergency-report.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function createBlackBoxEvidence(source, override = {}) {
  const decision = getDecisionSignalSummary();
  const record = createEvidenceRecord({
    source,
    photoProof: override.photoProof || (publicEmergencyData.latestReport ? publicEmergencyData.latestReport.image : null),
    gpsLocation: override.gpsLocation || publicEmergencyData.selectedLocation || safetyData.gpsLocation,
    timestamp: override.timestamp || formatDateTime(),
    riskLevel: override.riskLevel || decision.risk,
    action: override.action || decision.action,
    reportType: override.reportType || (publicEmergencyData.latestReport ? publicEmergencyData.latestReport.type : "System alert")
  });
  saveEvidenceRecord(record);
}

function createPlaceholderImage() {
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="g" x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stop-color="#0f1b33"/>
          <stop offset="100%" stop-color="#17284d"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" rx="28" fill="url(#g)"/>
      <circle cx="120" cy="108" r="48" fill="#ffd166" fill-opacity="0.9"/>
      <path d="M86 248h468" stroke="#6dd5fa" stroke-width="8" stroke-linecap="round"/>
      <path d="M102 224l78-86 72 48 80-104 118 126" fill="none" stroke="#ffd166" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="50%" y="310" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="#f8fbff">Public emergency image preview</text>
    </svg>` )}`;
}

function createStateSignature() {
  return `${safetyData.systemStatus}|${safetyData.riskLevel}|${safetyData.trackDamage}|${safetyData.obstacleStatus}|${safetyData.cameraDetection}|${safetyData.tamperStatus}`;
}

function updateSensorValues() {
  const previousSignature = createStateSignature();

  safetyData.aqi = Math.max(35, Math.min(190, safetyData.aqi + Math.round((Math.random() - 0.5) * 24)));
  safetyData.temperature = Number((safetyData.temperature + (Math.random() - 0.5) * 1.6).toFixed(1));
  safetyData.humidity = Math.max(30, Math.min(88, safetyData.humidity + Math.round((Math.random() - 0.5) * 5)));
  safetyData.co2 = Math.max(500, Math.min(980, safetyData.co2 + Math.round((Math.random() - 0.5) * 42)));
  safetyData.dust = Math.max(20, Math.min(96, safetyData.dust + Math.round((Math.random() - 0.5) * 8)));
  safetyData.smoke = Math.random() > 0.7 ? "Moderate" : "Low";
  safetyData.battery = Math.max(20, Math.min(96, safetyData.battery + Math.round((Math.random() - 0.5) * 8)));
  safetyData.charging = safetyData.battery >= 80 ? "Charging" : "Battery Saver";
  safetyData.cameraStatus = "Live Monitoring";

  const detectionOptions = ["Stone detected", "Vehicle detected", "Person detected", "Animal detected", "Clear track"];
  safetyData.cameraDetection = randomChoice(detectionOptions);

  safetyData.obstacleDistance = Math.max(2, Math.min(60, Math.round(safetyData.obstacleDistance + (Math.random() - 0.5) * 10)));
  safetyData.obstacleStatus = safetyData.obstacleDistance <= 10 ? "Obstacle Detected" : "Clear Track";

  safetyData.vibration = Math.random() > 0.8 ? "Abnormal Vibration" : "Normal";
  safetyData.irStatus = Math.random() > 0.75 ? randomChoice(["Person detected", "Animal detected", "Object detected"]) : "No Person / Animal";
  safetyData.crackStatus = Math.random() > 0.85 ? "Crack Detected" : "No Crack";
  safetyData.overheat = Math.random() > 0.82 ? "Overheating Risk" : "Normal";

  safetyData.trackDamage = safetyData.crackStatus === "Crack Detected" ? "Track Damage" : "No Damage";
  safetyData.tamperStatus = safetyData.vibration === "Abnormal Vibration" || safetyData.obstacleStatus === "Obstacle Detected" || safetyData.irStatus !== "No Person / Animal"
    ? "Suspicious Activity"
    : "Normal";

  safetyData.gpsLocation = "28.6139, 77.2090";
  safetyData.gpsTime = formatTime();
  safetyData.trainArrival = `${Math.max(2, Math.round(12 + (Math.random() - 0.5) * 4))} min`;

  const aqiStatus = getAQIStatus(safetyData.aqi);
  if (safetyData.trackDamage === "Track Damage") {
    safetyData.systemStatus = "Emergency Stop";
    safetyData.alertMessage = "Emergency Alert Sent Successfully";
    safetyData.actionMessage = "Stop Train";
    safetyData.emergencySent = true;
  } else if (safetyData.tamperStatus === "Suspicious Activity" || aqiStatus.label === "Moderate" || safetyData.overheat === "Overheating Risk") {
    safetyData.systemStatus = "Suspicious Activity";
    safetyData.alertMessage = "Emergency Alert Sent Successfully";
    safetyData.actionMessage = "Inspection Required";
    safetyData.emergencySent = true;
  } else {
    safetyData.systemStatus = "Safe";
    safetyData.alertMessage = "No emergency";
    safetyData.actionMessage = "Monitor";
    safetyData.emergencySent = false;
  }

  safetyData.riskLevel = getRiskLabel(safetyData.systemStatus);
  safetyData.lastAction = safetyData.systemStatus;
  safetyData.history.push(safetyData.aqi);
  if (safetyData.history.length > 8) safetyData.history.shift();

  const newSignature = createStateSignature();
  if (previousSignature !== newSignature && safetyData.systemStatus !== "Safe") {
    createBlackBoxEvidence("Automatic sensor alert");
  }
}

function updateHome() {
  const status = getAQIStatus(safetyData.aqi);
  const heroStation = document.getElementById("heroStation");
  const heroAQI = document.getElementById("heroAQI");
  const heroClock = document.getElementById("heroClock");
  const heroTemp = document.getElementById("heroTemp");
  const heroHumidity = document.getElementById("heroHumidity");
  const heroSmoke = document.getElementById("heroSmoke");
  const indexBattery = document.getElementById("indexBattery");
  const indexCamera = document.getElementById("indexCamera");
  const indexRisk = document.getElementById("indexRisk");
  const indexStatus = document.getElementById("indexStatus");
  const indexSafetyStatus = document.getElementById("indexSafetyStatus");
  const indexObstacle = document.getElementById("indexObstacle");
  const indexCameraDetection = document.getElementById("indexCameraDetection");

  if (heroStation) heroStation.textContent = safetyData.station;
  if (heroAQI) heroAQI.textContent = `${safetyData.aqi} (${status.label})`;
  if (heroClock) heroClock.textContent = formatTime();
  if (heroTemp) heroTemp.textContent = `${safetyData.temperature} °C`;
  if (heroHumidity) heroHumidity.textContent = `${safetyData.humidity}%`;
  if (heroSmoke) heroSmoke.textContent = safetyData.smoke;
  if (indexBattery) indexBattery.textContent = `${safetyData.battery}%`;
  if (indexCamera) indexCamera.textContent = safetyData.cameraStatus;
  if (indexRisk) indexRisk.textContent = safetyData.riskLevel;
  if (indexStatus) indexStatus.textContent = safetyData.systemStatus;
  if (indexSafetyStatus) {
    indexSafetyStatus.textContent = status.label;
    indexSafetyStatus.className = status.className;
  }
  if (indexObstacle) indexObstacle.textContent = `${safetyData.obstacleStatus} — ${safetyData.obstacleDistance} cm`;
  if (indexCameraDetection) indexCameraDetection.textContent = safetyData.cameraDetection;
}

function setAqiMeter() {
  const meter = document.getElementById("aqiMeter");
  if (!meter) return;
  const status = getAQIStatus(safetyData.aqi);
  const angle = Math.min(300, (safetyData.aqi / 200) * 300);
  meter.style.setProperty("--meter-angle", `${angle}deg`);
  meter.style.setProperty("--meter-color", status.color);
}

function drawAqiChart() {
  const canvas = document.getElementById("aqiChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const padding = 28;
  const points = safetyData.history;

  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const y = padding + ((height - padding * 2) / 3) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255,209,102,0.95)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((value, index) => {
    const x = padding + (index * (width - padding * 2)) / (points.length - 1);
    const y = height - padding - (value / 200) * (height - padding * 2);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.fillStyle = "#ffd166";
  points.forEach((value, index) => {
    const x = padding + (index * (width - padding * 2)) / (points.length - 1);
    const y = height - padding - (value / 200) * (height - padding * 2);
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function updateDashboard() {
  const status = getAQIStatus(safetyData.aqi);
  const statusBadge = document.getElementById("statusBadge");
  const riskLevel = document.getElementById("riskLevel");
  const trainArrivalTime = document.getElementById("trainArrivalTime");
  const refreshTime = document.getElementById("refreshTime");
  const aqiValue = document.getElementById("aqiValue");
  const aqiStatusLabel = document.getElementById("aqiStatusLabel");
  const aqiStatusText = document.getElementById("aqiStatusText");
  const temperatureValue = document.getElementById("temperatureValue");
  const humidityValue = document.getElementById("humidityValue");
  const smokeValue = document.getElementById("smokeValue");
  const dustValue = document.getElementById("dustValue");
  const co2Value = document.getElementById("co2Value");
  const vibrationValue = document.getElementById("vibrationValue");
  const ultrasonicValue = document.getElementById("ultrasonicValue");
  const irValue = document.getElementById("irValue");
  const crackValue = document.getElementById("crackValue");
  const overheatValue = document.getElementById("overheatValue");
  const batteryPercent = document.getElementById("batteryPercent");
  const chargingStatus = document.getElementById("chargingStatus");
  const cameraStatus = document.getElementById("cameraStatus");
  const cameraDetections = document.getElementById("cameraDetections");
  const obstacleStatus = document.getElementById("obstacleStatus");
  const obstacleDetails = document.getElementById("obstacleDetails");
  const detectorStatus = document.getElementById("detectorStatus");
  const detectorDetails = document.getElementById("detectorDetails");
  const trackDamageStatus = document.getElementById("trackDamageStatus");
  const trackDamageDetails = document.getElementById("trackDamageDetails");
  const gpsLocation = document.getElementById("gpsLocation");
  const gpsTime = document.getElementById("gpsTime");
  const emergencyBanner = document.getElementById("emergencyBanner");
  const emergencyMessage = document.getElementById("emergencyMessage");
  const actionMessage = document.getElementById("actionMessage");
  const sirenAlert = document.getElementById("sirenAlert");

  if (statusBadge) {
    statusBadge.textContent = safetyData.systemStatus;
    statusBadge.className = getStatusClass(safetyData.systemStatus);
  }
  if (riskLevel) {
    riskLevel.textContent = safetyData.riskLevel;
    riskLevel.className = getStatusClass(safetyData.systemStatus);
  }
  if (trainArrivalTime) trainArrivalTime.textContent = safetyData.trainArrival;
  if (refreshTime) refreshTime.textContent = formatTime();
  if (aqiValue) aqiValue.textContent = safetyData.aqi;
  if (aqiStatusLabel) aqiStatusLabel.textContent = status.label;
  if (aqiStatusText) {
    aqiStatusText.textContent = status.description;
    aqiStatusText.style.color = status.color;
  }
  if (temperatureValue) temperatureValue.textContent = `${safetyData.temperature} °C`;
  if (humidityValue) humidityValue.textContent = `${safetyData.humidity}%`;
  if (smokeValue) smokeValue.textContent = safetyData.smoke;
  if (dustValue) dustValue.textContent = `${safetyData.dust} µg/m³`;
  if (co2Value) co2Value.textContent = `${safetyData.co2} ppm`;
  if (vibrationValue) vibrationValue.textContent = safetyData.vibration;
  if (ultrasonicValue) ultrasonicValue.textContent = `${safetyData.obstacleDistance} cm`;
  if (irValue) irValue.textContent = safetyData.irStatus;
  if (crackValue) crackValue.textContent = safetyData.crackStatus;
  if (overheatValue) overheatValue.textContent = safetyData.overheat;
  if (batteryPercent) batteryPercent.textContent = `${safetyData.battery}%`;
  if (chargingStatus) chargingStatus.textContent = safetyData.charging;
  if (cameraStatus) cameraStatus.textContent = safetyData.cameraStatus;
  if (cameraDetections) cameraDetections.textContent = safetyData.cameraDetection;
  if (obstacleStatus) obstacleStatus.textContent = safetyData.obstacleStatus;
  if (obstacleDetails) obstacleDetails.textContent = `${safetyData.obstacleDistance} cm obstacle distance is being monitored.`;
  if (detectorStatus) detectorStatus.textContent = safetyData.systemStatus === "Safe" ? "All systems normal" : "Inspection required";
  if (detectorDetails) detectorDetails.textContent = `Vibration: ${safetyData.vibration} | IR: ${safetyData.irStatus}`;
  if (trackDamageStatus) trackDamageStatus.textContent = safetyData.trackDamage;
  if (trackDamageDetails) trackDamageDetails.textContent = safetyData.crackStatus === "Crack Detected" ? "Track crack detected in monitoring zone." : "Track integrity is currently stable.";
  if (gpsLocation) gpsLocation.textContent = safetyData.gpsLocation;
  if (gpsTime) gpsTime.textContent = safetyData.gpsTime;

  if (emergencyBanner) emergencyBanner.classList.toggle("hidden", safetyData.systemStatus === "Safe");
  if (emergencyMessage) emergencyMessage.textContent = safetyData.alertMessage;
  if (actionMessage) actionMessage.textContent = safetyData.actionMessage;
  if (sirenAlert) sirenAlert.classList.toggle("hidden", safetyData.systemStatus === "Safe");

  setAqiMeter();
  drawAqiChart();
  updateDecisionPanel();
}

function handleContactForm() {
  const form = document.getElementById("contactForm");
  const messageBox = document.getElementById("formMessage");
  if (!form || !messageBox) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const department = document.getElementById("department").value.trim();
    const message = document.getElementById("message").value.trim();

    if (!name || !email || !department || !message) {
      messageBox.textContent = "Please complete all fields before submitting.";
      messageBox.style.color = "#ff476a";
      return;
    }

    messageBox.textContent = `Thanks ${name}! Your enquiry for ${department} has been received. We will contact you at ${email}.`;
    messageBox.style.color = "#34d399";
    form.reset();
  });
}

function initPublicReportSystem() {
  const form = document.getElementById("publicReportForm");
  const captureButton = document.getElementById("captureLocationBtn");
  const reportType = document.getElementById("reportType");
  const preview = document.getElementById("reportPreview");
  const photoInput = document.getElementById("reportPhoto");
  const locationEl = document.getElementById("captureLocation");

  if (!form) return;

  setCaptureTimestamp();
  updatePublicReportStatusSummary(reportType ? reportType.value : "Track damage");
  if (captureButton) captureButton.addEventListener("click", captureLocation);
  if (reportType) {
    reportType.addEventListener("change", () => updatePublicReportStatusSummary(reportType.value));
  }

  if (photoInput) {
    photoInput.addEventListener("change", async (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const imageData = reader.result;
        const previewImage = document.getElementById("reportPreview");
        if (previewImage) {
          previewImage.src = imageData;
          previewImage.classList.remove("hidden");
        }
        const currentReport = publicEmergencyData.latestReport || publicEmergencyData.reports[0];
        if (currentReport) {
          currentReport.image = imageData;
        }
      };
      reader.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const file = photoInput && photoInput.files ? photoInput.files[0] : null;
    const type = reportType ? reportType.value : "Track damage";

    if (!file) {
      setPublicReportStatus("Please upload a photo before submitting the report.", "#ff476a");
      return;
    }

    if (!publicEmergencyData.selectedLocation || publicEmergencyData.selectedLocation === "Location not captured") {
      setPublicReportStatus("Please capture GPS location before submitting the report.", "#ffd166");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const newReport = {
        type,
        location: publicEmergencyData.selectedLocation,
        timestamp: publicEmergencyData.selectedTimestamp || formatDateTime(),
        status: getReportTypeDetails(type).aiStatus,
        risk: getReportTypeDetails(type).risk,
        image: reader.result,
        nearestStation: getReportTypeDetails(type).nearestStation,
        trainDriverWarning: getReportTypeDetails(type).trainDriverWarning,
        aiStatus: getReportTypeDetails(type).aiStatus
      };

      publicEmergencyData.reports.unshift(newReport);
      publicEmergencyData.latestReport = newReport;
      if (publicEmergencyData.reports.length > 6) publicEmergencyData.reports.pop();

      if (newReport.risk === "High") {
        safetyData.systemStatus = "Emergency Stop";
        safetyData.alertMessage = "Public emergency report received and control room notified.";
        safetyData.actionMessage = newReport.trainDriverWarning;
        safetyData.riskLevel = "High";
      } else {
        safetyData.systemStatus = "Suspicious Activity";
        safetyData.alertMessage = "Public emergency report received for inspection.";
        safetyData.actionMessage = newReport.trainDriverWarning;
        safetyData.riskLevel = "Medium";
      }

      createBlackBoxEvidence("Public emergency report", {
        photoProof: reader.result,
        gpsLocation: publicEmergencyData.selectedLocation,
        timestamp: publicEmergencyData.selectedTimestamp || formatDateTime(),
        riskLevel: newReport.risk,
        action: newReport.risk === "High" ? "Emergency stop alert" : "Inform nearest station",
        reportType: type
      });

      setPublicReportStatus(`Report submitted successfully. ${newReport.aiStatus} sent to control room.`, "#34d399");
      updatePublicReportDashboard();
      updateDecisionPanel();
      form.reset();
      if (preview) {
        preview.src = createPlaceholderImage();
        preview.classList.add("hidden");
      }
      setCaptureTimestamp();
      updatePublicReportStatusSummary(type);
      if (locationEl) locationEl.textContent = "Location not captured";
      publicEmergencyData.selectedLocation = "Location not captured";
    };

    reader.readAsDataURL(file);
  });

  updatePublicReportDashboard();
  updateDecisionPanel();
}

function revealOnScroll() {
  const reveals = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  reveals.forEach((item) => observer.observe(item));
}

function smoothScrollLinks() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = document.querySelector(link.getAttribute("href"));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function hideLoadingScreen() {
  const loadingScreen = document.getElementById("loading-screen");
  if (!loadingScreen) return;
  window.setTimeout(() => loadingScreen.classList.add("hidden"), 800);
}

function init() {
  document.querySelectorAll("#year").forEach((yearEl) => {
    yearEl.textContent = new Date().getFullYear();
  });

  updateSensorValues();
  updateHome();
  updateDashboard();
  renderEvidenceLog();
  revealOnScroll();
  smoothScrollLinks();
  handleContactForm();
  initPublicReportSystem();
  hideLoadingScreen();

  const downloadButton = document.getElementById("downloadEmergencyReportBtn");
  if (downloadButton) {
    downloadButton.addEventListener("click", downloadEmergencyReport);
  }

  setInterval(() => {
    updateSensorValues();
    updateHome();
    updateDashboard();
  }, 3000);
}

init();
