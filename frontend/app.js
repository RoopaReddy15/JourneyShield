
// ======================================
// JOURNEYSHIELD
// ======================================

const themeSelector = document.getElementById("theme");
const locationCache = new Map();

let latestTemperature = null;
let latestWeatherCode = null;
let latestIsDay = null;

// ======================================
// ADAPTIVE THEMES
// ======================================

function getWeatherTheme() {
    const code = latestWeatherCode;

    if (!Number.isFinite(code)) {
        return window.matchMedia(
            "(prefers-color-scheme: dark)"
        ).matches ? "dark" : "light";
    }

    if (code >= 95) return "storm";
    if ([45, 48].includes(code)) return "fog";

    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return "snow";
    }

    if (code >= 51 && code <= 82) return "rain";
    if ([1, 2, 3].includes(code)) return "cloudy";

    if (code === 0) {
        return latestIsDay === 1 ? "sunny" : "dark";
    }

    return "mild";
}

function applyTheme(theme) {
    document.documentElement.dataset.theme =
        theme === "auto" ? getWeatherTheme() : theme;

    localStorage.setItem("journeyshield-theme", theme);
}

themeSelector.value =
    localStorage.getItem("journeyshield-theme") || "dark";

applyTheme(themeSelector.value);

themeSelector.addEventListener("change", () => {
    applyTheme(themeSelector.value);
});

// ======================================
// COMMON CITIES AND ALIASES
// ======================================

const cities = [
    ["Hyderabad", "Telangana", ["Hyd"]],
    ["Visakhapatnam", "Andhra Pradesh", ["Vizag", "Waltair"]],
    ["Vijayawada", "Andhra Pradesh", ["Bezawada"]],
    ["Kadapa", "Andhra Pradesh", ["Cuddapah"]],
    ["Tirupati", "Andhra Pradesh", []],
    ["Kurnool", "Andhra Pradesh", []],
    ["Nellore", "Andhra Pradesh", []],
    ["Guntur", "Andhra Pradesh", []],
    ["Rajamahendravaram", "Andhra Pradesh", ["Rajahmundry"]],
    ["Bengaluru", "Karnataka", ["Bangalore"]],
    ["Mysuru", "Karnataka", ["Mysore"]],
    ["Mangaluru", "Karnataka", ["Mangalore"]],
    ["Chennai", "Tamil Nadu", ["Madras"]],
    ["Coimbatore", "Tamil Nadu", []],
    ["Mumbai", "Maharashtra", ["Bombay"]],
    ["Pune", "Maharashtra", ["Poona"]],
    ["Delhi", "Delhi", ["New Delhi"]],
    ["Kolkata", "West Bengal", ["Calcutta"]],
    ["Ahmedabad", "Gujarat", []],
    ["Jaipur", "Rajasthan", []],
    ["Kochi", "Kerala", ["Cochin"]],
    ["Thiruvananthapuram", "Kerala", ["Trivandrum"]],
    ["Lucknow", "Uttar Pradesh", []],
    ["Patna", "Bihar", []],
    ["Chandigarh", "Chandigarh", []]
];

function normalize(text) {
    return text.toLowerCase()
        .replace(/[\s,.'-]/g, "");
}

// Calculate spelling difference

function editDistance(a, b) {
    const dp = Array.from(
        { length: a.length + 1 },
        () => Array(b.length + 1).fill(0)
    );

    for (let i = 0; i <= a.length; i++) dp[i][0] = i;
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] +
                    (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        }
    }

    return dp[a.length][b.length];
}

function findLocalCities(query) {
    const q = normalize(query);

    if (q.length < 2) return [];

    const matches = [];

    for (const [name, state, aliases] of cities) {
        const names = [name, ...aliases].map(normalize);

        let score = Infinity;

        for (const candidate of names) {
            if (candidate.startsWith(q)) {
                score = 0;
            } else if (candidate.includes(q)) {
                score = Math.min(score, 2);
            } else if (q.length >= 4) {
                const distance = Math.min(
                    editDistance(q, candidate),
                    editDistance(
                        q,
                        candidate.slice(0, q.length)
                    )
                );

                if (distance <= (q.length >= 5 ? 2 : 1)) {
                    score = Math.min(score, 5 + distance);
                }
            }
        }

        if (Number.isFinite(score)) {
            matches.push({
                name,
                state,
                label: name + ", " + state,
                score,
                hint: aliases.length
                    ? "Also known as " + aliases.join(", ")
                    : "India"
            });
        }
    }

    return matches
        .sort((a, b) => a.score - b.score)
        .slice(0, 6);
}

// ======================================
// API UTILITIES
// ======================================

async function fetchJSON(url) {
    const response = await fetch(url, {
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error("API request failed: " + response.status);
    }

    return response.json();
}

async function searchLocations(query, count = 8) {
    const url =
        "https://geocoding-api.open-meteo.com/v1/search" +
        "?name=" + encodeURIComponent(query) +
        "&count=" + count +
        "&language=en&countryCode=IN";

    const data = await fetchJSON(url);

    return data.results || [];
}

async function getCoordinates(city) {
    const cached = locationCache.get(normalize(city));

    if (cached) return cached;

    // Resolve exact common aliases.

    const known = cities.find(([name, state, aliases]) =>
        [name, name + ", " + state, ...aliases]
            .some(value => normalize(value) === normalize(city))
    );

    const query = known
        ? known[0] + ", " + known[1]
        : city;

    const results = await searchLocations(query, 1);

    if (!results.length) {
        throw new Error(
            "Location not found. Please choose a suggested city."
        );
    }

    return results[0];
}

// ======================================
// AUTOCOMPLETE STYLING
// ======================================

const dropdownStyles = document.createElement("style");

dropdownStyles.textContent = `
.location-wrapper {
    position: relative;
    width: 100%;
}

.location-wrapper input {
    width: 100%;
}

.location-menu {
    position: absolute;
    top: calc(100% + 7px);
    left: 0;
    right: 0;
    z-index: 300;
    padding: 6px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 12px 30px rgba(0,0,0,.25);
    max-height: 280px;
    overflow-y: auto;
}

.location-menu[hidden] {
    display: none;
}

.location-option {
    padding: 12px;
    border-radius: 8px;
    cursor: pointer;
    transition: background .2s;
}

.location-option:hover,
.location-option.active {
    background: var(--card);
}

.location-option strong {
    display: block;
    color: var(--text);
    font-size: 15px;
}

.location-option small,
.location-message {
    color: var(--muted);
    font-size: 12px;
}

.location-message {
    padding: 12px;
}
`;

document.head.appendChild(dropdownStyles);

// ======================================
// INTERACTIVE LOCATION AUTOCOMPLETE
// ======================================

function setupAutocomplete(inputId) {
    const input = document.getElementById(inputId);

    const wrapper = document.createElement("div");
    wrapper.className = "location-wrapper";

    input.before(wrapper);
    wrapper.appendChild(input);

    const menu = document.createElement("div");

    menu.className = "location-menu";
    menu.id = inputId + "-suggestions";
    menu.hidden = true;
    menu.setAttribute("role", "listbox");

    wrapper.appendChild(menu);

    input.setAttribute("autocomplete", "off");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", menu.id);
    input.setAttribute("aria-expanded", "false");

    let timer;
    let version = 0;
    let items = [];
    let active = -1;

    function closeMenu() {
        menu.hidden = true;
        input.setAttribute("aria-expanded", "false");
        input.removeAttribute("aria-activedescendant");
    }

    function selectItem(item) {
        version++;
        clearTimeout(timer);

        input.value = item.label;

        if (item.location) {
            locationCache.set(
                normalize(item.label),
                item.location
            );
        }

        closeMenu();
    }

    function render(results, message = "") {
        items = results;
        active = -1;
        menu.replaceChildren();

        input.removeAttribute("aria-activedescendant");

        for (let i = 0; i < results.length; i++) {
            const item = results[i];
            const option = document.createElement("div");
            const title = document.createElement("strong");
            const detail = document.createElement("small");

            option.className = "location-option";
            option.id = inputId + "-option-" + i;

            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");

            title.textContent = item.label;
            detail.textContent = item.hint || "India";

            option.append(title, detail);

            option.addEventListener("mousedown", event => {
                event.preventDefault();
            });

            option.addEventListener("click", () => {
                selectItem(item);
            });

            menu.appendChild(option);
        }

        if (!results.length) {
            const info = document.createElement("div");
            info.className = "location-message";
            info.textContent = message;
            menu.appendChild(info);
        }

        menu.hidden = false;
        input.setAttribute("aria-expanded", "true");
    }

    input.addEventListener("input", () => {
        clearTimeout(timer);

        const query = input.value.trim();
        const token = ++version;

        if (query.length < 2) {
            closeMenu();
            return;
        }

        // Immediate suggestions without an API request.

        const local = findLocalCities(query);

        render(
            local,
            "Searching for locations..."
        );

        if (query.length < 3) return;

        // Fetch more locations after a short pause.

        timer = setTimeout(async () => {
            try {
                const locations = await searchLocations(query);

                if (token !== version) return;
                if (document.activeElement !== input) return;

                const remote = locations.map(location => ({
                    name: location.name,
                    state: location.admin1 || "",
                    label: [
                        location.name,
                        location.admin1
                    ].filter(Boolean).join(", "),
                    hint: location.admin2 || "India",
                    location
                }));

                const combined = [];
                const seen = new Set();

                for (const item of [...remote, ...local]) {
                    const key = normalize(item.label);

                    if (!seen.has(key)) {
                        seen.add(key);
                        combined.push(item);
                    }
                }

                render(
                    combined.slice(0, 8),
                    "No matches. Try another spelling."
                );

            } catch {
                if (
                    token === version &&
                    document.activeElement === input
                ) {
                    render(
                        local,
                        "Location search unavailable. Try again."
                    );
                }
            }
        }, 250);
    });

    input.addEventListener("keydown", event => {
        if (menu.hidden) return;

        if (event.key === "Escape") {
            closeMenu();
            return;
        }

        if (!items.length) return;

        if (event.key === "ArrowDown") {
            event.preventDefault();
            active = (active + 1) % items.length;
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            active = active <= 0
                ? items.length - 1
                : active - 1;
        } else if (event.key === "Enter" && active >= 0) {
            event.preventDefault();
            selectItem(items[active]);
            return;
        } else {
            return;
        }

        const options =
            menu.querySelectorAll(".location-option");

        options.forEach((option, i) => {
            option.classList.toggle("active", i === active);

            option.setAttribute(
                "aria-selected",
                String(i === active)
            );
        });

        input.setAttribute(
            "aria-activedescendant",
            options[active].id
        );

        options[active].scrollIntoView({
            block: "nearest"
        });
    });

    input.addEventListener("blur", () => {
        version++;
        clearTimeout(timer);
        closeMenu();
    });
}

setupAutocomplete("origin");
setupAutocomplete("destination");

// ======================================
// WEATHER AND AIR QUALITY
// ======================================

function weatherLabel(code) {
    if (code === 0) return "Clear sky";
    if ([1, 2, 3].includes(code)) return "Cloudy";
    if ([45, 48].includes(code)) return "Fog";
    if (code >= 51 && code <= 57) return "Drizzle";
    if (code >= 61 && code <= 67) return "Rain";

    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return "Snow";
    }

    if (code >= 80 && code <= 82) return "Rain showers";
    if (code >= 95) return "Thunderstorm";

    return "Other conditions";
}

function displayValue(id, value, unit) {
    document.getElementById(id).textContent =
        Number.isFinite(value)
            ? value + " " + unit
            : "Unavailable";
}

async function loadWeather(city) {
    const status = document.getElementById("weather-status");

    const weatherIds = [
        "temperature", "visibility", "humidity",
        "wind", "conditions", "aqi"
    ];

    weatherIds.forEach(id => {
        document.getElementById(id).textContent = "—";
    });

    latestTemperature = null;
    latestWeatherCode = null;
    latestIsDay = null;

    status.textContent = "Loading climate information...";
    applyTheme(themeSelector.value);

    try {
        const location = await getCoordinates(city);

        const coordinates =
            "?latitude=" + location.latitude +
            "&longitude=" + location.longitude;

        const weatherURL =
            "https://api.open-meteo.com/v1/forecast" +
            coordinates +
            "&current=temperature_2m,relative_humidity_2m," +
            "weather_code,wind_speed_10m,visibility,is_day" +
            "&timezone=auto";

        const airURL =
            "https://air-quality-api.open-meteo.com/v1/air-quality" +
            coordinates +
            "&current=us_aqi,pm2_5,pm10" +
            "&timezone=auto";

        // Fetch both APIs concurrently.

        const [weatherResult, airResult] =
            await Promise.allSettled([
                fetchJSON(weatherURL),
                fetchJSON(airURL)
            ]);

        const details = [
            location.name +
            (location.admin1 ? ", " + location.admin1 : "")
        ];

        // Weather results

        if (
            weatherResult.status === "fulfilled" &&
            weatherResult.value.current
        ) {
            const data = weatherResult.value;
            const weather = data.current;

            latestTemperature = weather.temperature_2m;
            latestWeatherCode = weather.weather_code;
            latestIsDay = weather.is_day;

            displayValue(
                "temperature", weather.temperature_2m, "°C"
            );

            displayValue(
                "visibility", weather.visibility, "m"
            );

            displayValue(
                "humidity", weather.relative_humidity_2m, "%"
            );

            displayValue(
                "wind", weather.wind_speed_10m, "km/h"
            );

            document.getElementById("conditions").textContent =
                weatherLabel(weather.weather_code);

            details.push(
                "Weather model: Open-Meteo · " +
                weather.time.replace("T", " ") +
                " · " + data.timezone
            );

        } else {
            details.push("Weather unavailable.");
        }

        // Air-quality results

        if (
            airResult.status === "fulfilled" &&
            airResult.value.current
        ) {
            const air = airResult.value.current;

            displayValue("aqi", air.us_aqi, "US AQI");

            details.push(
                "Air quality model: CAMS / Open-Meteo · " +
                air.time.replace("T", " ") +
                " · PM2.5: " + (air.pm2_5 ?? "Unavailable") +
                " µg/m³ · PM10: " +
                (air.pm10 ?? "Unavailable") + " µg/m³"
            );

        } else {
            document.getElementById("aqi").textContent =
                "Unavailable";

            details.push("Air quality unavailable.");

            console.error("Air-quality result:", airResult);
        }

        status.textContent = details.join(" | ");

        applyTheme(themeSelector.value);

    } catch (error) {
        status.textContent = error.message;
        console.error(error);
    }
}

// ======================================
// JOURNEY FORM
// ======================================

document.getElementById("journey-form")
    .addEventListener("submit", async function (event) {
        event.preventDefault();

        const origin =
            document.getElementById("origin").value.trim();

        const button =
            this.querySelector('button[type="submit"]');

        button.disabled = true;
        button.textContent = "Analyzing conditions...";

        try {
            await Promise.all([
            loadWeather(origin),
            loadJourneys(this)
        ]);
        } finally {
            button.disabled = false;
            button.textContent = "Find Journey Options";
        }
    });


// ======================================
// JOURNEY RECOMMENDATIONS
// ======================================

function canonicalCity(text) {

    const known = cities.find(([name, state, aliases]) =>
        [name, ...aliases].some(
            value => normalize(value) ===
                normalize(text.split(",")[0].trim())
        )
    );

    return known
        ? known[0]
        : text.split(",")[0].trim();
}

function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return `${hours}h ${remaining}m`;
}

function renderJourneys(result) {

    const section = document.getElementById("results");

    section.replaceChildren();

    const heading = document.createElement("h2");
    heading.textContent = "Journey recommendations";

    const notice = document.createElement("p");

    notice.textContent =
        "Simulated transport schedules — not live fares or availability.";

    section.append(heading, notice);
    section.appendChild(createRecoveryPanel(result));

    if (!result.journeys.length) {

        const message = document.createElement("p");

        message.textContent =
            "No feasible journey in our demo network. Try a different city, budget or transport preference.";

        section.appendChild(message);
        return;
    }

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gap = "18px";

    result.journeys.forEach((journey, index) => {

        const card = document.createElement("article");
        card.className = "assistance-card";

        const title = document.createElement("h3");

        const modes = journey.legs.map(leg =>
            leg.mode.toUpperCase()
        ).join(" → ");

        title.textContent = modes;

        const label = document.createElement("p");

        label.textContent = index === 0
            ? "⭐ Best match for your selected priority"
            : "Alternative journey";

        const summary = document.createElement("h2");

        summary.textContent =
            "₹" + journey.total_cost.toLocaleString("en-IN") +
            " · " + formatDuration(journey.total_minutes);

        const information = document.createElement("p");

        information.textContent =
            "Arrival: " + journey.arrival +
            " | Transfers: " + journey.transfers +
            " | Demo comfort rating: " + journey.comfort + "/5";

        const details = document.createElement("details");

        const detailHeading =
            document.createElement("summary");

        detailHeading.textContent =
            "View complete journey ↓";

        details.appendChild(detailHeading);

        journey.legs.forEach(leg => {

            const item = document.createElement("p");

            item.textContent =
                leg.from + " → " + leg.to +
                " | " + leg.mode.toUpperCase() +
                " | " + leg.departure_actual +
                " → " + leg.arrival_actual +
                " | ₹" + leg.cost +
                (
                    leg.delay_minutes
                        ? " | Delay: " +
                          leg.delay_minutes + " min"
                        : ""
                );

            details.appendChild(item);
        });

        card.append(
            label,
            title,
            summary,
            information,
            details
        );

        const link = document.createElement("a");

        link.className = "primary-button";

        link.href =
            "assistance.html?service=transport&city=" +
            encodeURIComponent(result.origin);

        link.textContent = "Explore transport providers";

        card.appendChild(link);

        if (journey.overnight) {

            const overnight = document.createElement("p");

            overnight.textContent =
                "This journey extends into the next day. Consider accommodation if necessary.";

            const hotelLink = document.createElement("a");

            const overnightLeg = journey.legs.find(
                leg => leg.departure_actual.startsWith("Day")
            );

            hotelLink.href =
                "assistance.html?service=hotels&city=" +
                encodeURIComponent(
                    overnightLeg?.from || result.origin
                );

            hotelLink.className = "primary-button";
            hotelLink.textContent = "Explore accommodation";

            card.append(overnight, hotelLink);
        }

        grid.appendChild(card);
    });

    section.appendChild(grid);
}


// ======================================
// CONNECT TO THE PYTHON API
// ======================================

async function loadJourneys(
    form,
    delays = {},
    cancelled = []
) {
    activeDisruption = {
        delays,
        cancelled
    };

    const resultSection =
        document.getElementById("results");

    resultSection.textContent =
        "Calculating journey alternatives...";

    const origin = canonicalCity(
        document.getElementById("origin").value
    );

    const destination = canonicalCity(
        document.getElementById("destination").value
    );

    const modes = Array.from(
        form.querySelectorAll(
            'input[name="mode"]:checked'
        )
    ).map(input => input.value);

    const payload = {
        origin,
        destination,
        budget: Number(
            document.getElementById("budget").value
        ),
        priority:
            document.getElementById("priority").value,
        modes,
        start_time: "08:00",
        delays,
        cancelled
    };

    sessionStorage.setItem(
        "journeyshield-city", origin
    );

    try {

        const response = await fetch(
            "http://127.0.0.1:8001/api/journeys",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(15000)
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Journey calculation failed."
            );
        }

        renderJourneys(data);

    } catch (error) {

        resultSection.textContent =
            "Unable to calculate journeys: " + error.message;
    }
}



// ======================================
// DISRUPTION RECOVERY SIMULATOR
// ======================================

let activeDisruption = {
    delays: {},
    cancelled: []
};

let availableServices = new Map();

function createRecoveryPanel(result) {

    const isDisrupted =
        Object.keys(activeDisruption.delays).length > 0 ||
        activeDisruption.cancelled.length > 0;

    if (!isDisrupted) {

        availableServices.clear();

        for (const journey of result.journeys) {
            for (const leg of journey.legs) {
                availableServices.set(leg.id, leg);
            }
        }
    }

    const panel = document.createElement("div");

    panel.className = "assistance-card";
    panel.style.marginBottom = "24px";

    const heading = document.createElement("h3");

    heading.textContent = "⚡ Disruption Recovery Simulator";

    const description = document.createElement("p");

    description.textContent = isDisrupted
        ? "Simulated disruption active. Journey alternatives have been recalculated."
        : "Test how JourneyShield responds to a delayed or cancelled transport service.";

    panel.append(heading, description);

    const grid = document.createElement("div");
    grid.className = "form-grid";

    const serviceLabel = document.createElement("label");
    serviceLabel.textContent = "Affected transport service";

    const serviceSelect = document.createElement("select");

    for (const [id, leg] of availableServices) {

        const option = document.createElement("option");

        option.value = id;

        option.textContent =
            id + " · " +
            leg.from + " → " + leg.to +
            " · " + leg.mode.toUpperCase();

        serviceSelect.appendChild(option);
    }

    serviceLabel.appendChild(serviceSelect);

    const eventLabel = document.createElement("label");
    eventLabel.textContent = "Simulated event";

    const eventSelect = document.createElement("select");

    const events = [
        ["delay", "Fog-related delay"],
        ["rain", "Weather-related delay"],
        ["cancel", "Service cancelled"]
    ];

    for (const [value, text] of events) {

        const option = document.createElement("option");

        option.value = value;
        option.textContent = text;

        eventSelect.appendChild(option);
    }

    eventLabel.appendChild(eventSelect);

    const delayLabel = document.createElement("label");
    delayLabel.textContent = "Delay duration (minutes)";

    const delayInput = document.createElement("input");

    delayInput.type = "number";
    delayInput.min = "1";
    delayInput.max = "720";
    delayInput.value = "90";

    delayLabel.appendChild(delayInput);

    eventSelect.addEventListener("change", () => {
        delayLabel.hidden =
            eventSelect.value === "cancel";
    });

    grid.append(
        serviceLabel,
        eventLabel,
        delayLabel
    );

    panel.appendChild(grid);

    const simulate = document.createElement("button");

    simulate.type = "button";
    simulate.textContent = "Simulate & Recalculate";

    simulate.disabled = availableServices.size === 0;

    simulate.addEventListener("click", async () => {

        const serviceId = serviceSelect.value;

        if (!serviceId) return;

        const form =
            document.getElementById("journey-form");

        if (eventSelect.value === "cancel") {

            await loadJourneys(
                form,
                {},
                [serviceId]
            );

        } else {

            const minutes = Number(delayInput.value);

            if (
                !Number.isInteger(minutes) ||
                minutes < 1 ||
                minutes > 720
            ) {

                delayInput.reportValidity();
                return;
            }

            await loadJourneys(
                form,
                {[serviceId]: minutes},
                []
            );
        }
    });

    const reset = document.createElement("button");

    reset.type = "button";
    reset.textContent = "Reset Simulation";
    reset.style.marginLeft = "12px";

    reset.addEventListener("click", async () => {

        await loadJourneys(
            document.getElementById("journey-form")
        );
    });

    panel.append(simulate, reset);

    return panel;
}


