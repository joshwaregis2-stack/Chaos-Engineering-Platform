const state = {
  totalExperiments: 0,
  resilienceScore: 92,
  activeExperiments: [],
  logs: [],
  chartLabels: [],
  chartData: []
};

const impactByFailureType = {
  "Latency Injection": 1.2,
  "CPU Starvation": 1.05,
  "Memory Leak": 1.15,
  "Regional Failure": 1.4
};

const blastRadiusMultiplier = {
  Small: 0.85,
  Medium: 1,
  Large: 1.25
};

const elements = {
  experimentForm: document.getElementById("experimentForm"),
  experimentName: document.getElementById("experimentName"),
  failureType: document.getElementById("failureType"),
  intensity: document.getElementById("intensity"),
  intensityValue: document.getElementById("intensityValue"),
  duration: document.getElementById("duration"),
  blastRadius: document.getElementById("blastRadius"),
  totalExperiments: document.getElementById("totalExperiments"),
  activeExperimentsCount: document.getElementById("activeExperimentsCount"),
  systemHealth: document.getElementById("systemHealth"),
  resilienceScore: document.getElementById("resilienceScore"),
  healthBadgeText: document.getElementById("healthBadgeText"),
  activeExperimentsList: document.getElementById("activeExperimentsList"),
  logsTableBody: document.getElementById("logsTableBody"),
  toastContainer: document.getElementById("toastContainer")
};

const ctx = document.getElementById("resilienceChart");
const resilienceChart = new Chart(ctx, {
  type: "line",
  data: {
    labels: [],
    datasets: [
      {
        label: "Resilience Score",
        data: [],
        borderColor: "#4fd1c5",
        backgroundColor: "rgba(79, 209, 197, 0.16)",
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 5
      }
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#e6f0ff"
        }
      }
    },
    scales: {
      x: {
        ticks: {
          color: "#8ca5c7"
        },
        grid: {
          color: "rgba(144, 190, 255, 0.08)"
        }
      },
      y: {
        min: 0,
        max: 100,
        ticks: {
          color: "#8ca5c7"
        },
        grid: {
          color: "rgba(144, 190, 255, 0.08)"
        }
      }
    }
  }
});

function getHealthStatus(score) {
  if (score > 80) {
    return "Healthy";
  }
  if (score >= 50) {
    return "Degraded";
  }
  return "Critical";
}

function updateHealthStyles(status) {
  const badge = elements.healthBadgeText.parentElement;
  const dot = badge.querySelector(".pulse-dot");
  const map = {
    Healthy: {
      background: "rgba(88, 214, 141, 0.1)",
      dot: "#58d68d"
    },
    Degraded: {
      background: "rgba(246, 196, 83, 0.12)",
      dot: "#f6c453"
    },
    Critical: {
      background: "rgba(255, 107, 107, 0.12)",
      dot: "#ff6b6b"
    }
  };

  const theme = map[status];
  badge.style.background = theme.background;
  dot.style.background = theme.dot;
}

function addChartPoint(score) {
  const timestamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  state.chartLabels.push(timestamp);
  state.chartData.push(score);

  if (state.chartLabels.length > 12) {
    state.chartLabels.shift();
    state.chartData.shift();
  }

  resilienceChart.data.labels = [...state.chartLabels];
  resilienceChart.data.datasets[0].data = [...state.chartData];
  resilienceChart.update();
}

function renderDashboard() {
  const healthStatus = getHealthStatus(state.resilienceScore);

  elements.totalExperiments.textContent = state.totalExperiments;
  elements.activeExperimentsCount.textContent = state.activeExperiments.length;
  elements.systemHealth.textContent = healthStatus;
  elements.resilienceScore.textContent = state.resilienceScore;
  elements.healthBadgeText.textContent = `System ${healthStatus}`;

  updateHealthStyles(healthStatus);
  renderActiveExperiments();
  renderLogs();
}

function renderActiveExperiments() {
  if (state.activeExperiments.length === 0) {
    elements.activeExperimentsList.innerHTML =
      '<p class="empty-state">No active experiments. Launch one to begin the simulation.</p>';
    return;
  }

  elements.activeExperimentsList.innerHTML = state.activeExperiments
    .map((experiment) => `
      <div class="active-item">
        <div class="active-item-header">
          <div>
            <h4>${experiment.name}</h4>
            <div class="active-meta">
              <span>${experiment.failureType}</span>
              <span>Intensity ${experiment.intensity}</span>
              <span>${experiment.blastRadius} blast radius</span>
            </div>
          </div>
        </div>
        <div class="active-item-actions">
          <span class="countdown">${experiment.remaining}s remaining</span>
          <button class="stop-btn" data-id="${experiment.id}">Stop Experiment</button>
        </div>
      </div>
    `)
    .join("");

  elements.activeExperimentsList.querySelectorAll(".stop-btn").forEach((button) => {
    button.addEventListener("click", () => stopExperiment(button.dataset.id));
  });
}

function renderLogs() {
  if (state.logs.length === 0) {
    elements.logsTableBody.innerHTML =
      '<tr><td colspan="4" class="empty-table">No experiments logged yet.</td></tr>';
    return;
  }

  elements.logsTableBody.innerHTML = state.logs
    .slice()
    .reverse()
    .map((log) => `
      <tr>
        <td>${log.name}</td>
        <td>${log.failureType}</td>
        <td>
          <span class="status-badge status-${log.status.toLowerCase()}">${log.status}</span>
        </td>
        <td>${log.impactScore}</td>
      </tr>
    `)
    .join("");
}

function showToast(title, message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<strong>${title}</strong><p>${message}</p>`;
  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "all 0.25s ease";
  }, 2800);

  setTimeout(() => {
    toast.remove();
  }, 3200);
}

function calculateImpact({ failureType, intensity, duration, blastRadius }) {
  const failureWeight = impactByFailureType[failureType];
  const blastWeight = blastRadiusMultiplier[blastRadius];
  const durationWeight = Math.min(duration / 30, 1.5);
  const impact = Math.round(intensity * failureWeight * blastWeight * (0.7 + durationWeight));
  return Math.max(8, Math.min(impact, 100));
}

function adjustResilience(change) {
  state.resilienceScore = Math.max(0, Math.min(100, state.resilienceScore + change));
  addChartPoint(state.resilienceScore);
  renderDashboard();
}

function updateLogStatus(id, status) {
  const log = state.logs.find((entry) => entry.id === id);
  if (log) {
    log.status = status;
  }
}

function completeExperiment(id, status = "Completed") {
  const experimentIndex = state.activeExperiments.findIndex((item) => item.id === id);

  if (experimentIndex === -1) {
    return;
  }

  const experiment = state.activeExperiments[experimentIndex];
  clearInterval(experiment.intervalId);
  clearTimeout(experiment.timeoutId);

  state.activeExperiments.splice(experimentIndex, 1);
  updateLogStatus(id, status);

  const recoveryBoost = status === "Completed" ? 8 : 4;
  adjustResilience(recoveryBoost);
  renderDashboard();
  showToast(
    status === "Completed" ? "Experiment Completed" : "Experiment Stopped",
    `${experiment.name} is now ${status.toLowerCase()}.`
  );
}

function stopExperiment(id) {
  completeExperiment(id, "Stopped");
}

function startExperiment(config) {
  const impactScore = calculateImpact(config);
  const initialDrop = Math.max(5, Math.round(impactScore * 0.18));
  const experimentId = `exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const experiment = {
    id: experimentId,
    ...config,
    impactScore,
    remaining: config.duration,
    intervalId: null,
    timeoutId: null
  };

  state.totalExperiments += 1;
  state.activeExperiments.push(experiment);
  state.logs.push({
    id: experimentId,
    name: config.name,
    failureType: config.failureType,
    status: "Running",
    impactScore
  });

  adjustResilience(-initialDrop);

  experiment.intervalId = setInterval(() => {
    const active = state.activeExperiments.find((item) => item.id === experimentId);
    if (!active) {
      return;
    }

    active.remaining -= 1;
    if (active.remaining <= 0) {
      active.remaining = 0;
    }

    const recurringImpact =
      config.failureType === "Latency Injection"
        ? -2
        : config.intensity > 75
          ? -3
          : -1;

    adjustResilience(recurringImpact);
    renderDashboard();
  }, 1000);

  experiment.timeoutId = setTimeout(() => {
    completeExperiment(experimentId, "Completed");
  }, config.duration * 1000);

  renderDashboard();
  showToast("Experiment Started", `${config.name} is now running with impact score ${impactScore}.`);
}

elements.intensity.addEventListener("input", (event) => {
  elements.intensityValue.textContent = event.target.value;
});

elements.experimentForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const config = {
    name: elements.experimentName.value.trim(),
    failureType: elements.failureType.value,
    intensity: Number(elements.intensity.value),
    duration: Number(elements.duration.value),
    blastRadius: elements.blastRadius.value
  };

  if (!config.name || config.duration <= 0) {
    showToast("Invalid Experiment", "Provide a name and a duration longer than zero.");
    return;
  }

  startExperiment(config);
  elements.experimentForm.reset();
  elements.intensity.value = 45;
  elements.intensityValue.textContent = "45";
});

addChartPoint(state.resilienceScore);
renderDashboard();
