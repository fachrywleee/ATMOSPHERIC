
"use strict";

// ==========================================
// ATMOSPHERIC v6
// WEATHER INTELLIGENCE
// ==========================================


// DOM SHORTCUT
const $ = selector => document.querySelector(selector);

const lightMapTiles =
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

const darkMapTiles =
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";


// DOM ELEMENTS
const cityInput = $("#city-input");
const searchButton = $("#search-btn");
const message = $("#message");
const themeToggle = $("#theme-toggle");


// APPLICATION STATE
let currentLocation = null;
let temperatureChart = null;
let weatherMap = null;
let mapMarkers = null;
let mapTileLayer = null;
let requestController = null;


// ==========================================
// 1. THEME MANAGEMENT
// ==========================================

function getSavedTheme() {

    try {

        return localStorage.getItem("atmospheric-theme") === "dark"
            ? "dark"
            : "light";

    } catch {

        return "light";

    }

}


function applyTheme(theme) {

    const isDark = theme === "dark";

    document.documentElement.dataset.theme = theme;

    themeToggle.textContent = isDark
        ? "☀ LIGHT MODE"
        : "☾ DARK MODE";

    themeToggle.setAttribute(
        "aria-label",
        isDark
            ? "Switch to light mode"
            : "Switch to dark mode"
    );

    // Update browser theme color
    document.querySelector('meta[name="theme-color"]')
        .setAttribute(
            "content",
            isDark ? "#151515" : "#eae8e1"
        );

    // Update existing chart
    if (temperatureChart) {

        const scales = temperatureChart.options.scales;

        scales.x.ticks.color =
            isDark ? "#99958d" : "#77746d";

        scales.y.ticks.color =
            isDark ? "#99958d" : "#77746d";

        scales.y.grid.color =
            isDark ? "#393632" : "#dedbd2";

        temperatureChart.update("none");

    }

    // Switch map tiles
    if (mapTileLayer) {

        const tileURL = isDark
            ? darkMapTiles
            : lightMapTiles;

        mapTileLayer.setUrl(tileURL);

    }

    try {

        localStorage.setItem(
            "atmospheric-theme",
            theme
        );

    } catch (error) {

        console.error("Could not save theme:", error);

    }

}


// THEME BUTTON
themeToggle.addEventListener("click", () => {

    const currentTheme =
        document.documentElement.dataset.theme;

    applyTheme(
        currentTheme === "dark" ? "light" : "dark"
    );

});


// RESTORE SAVED THEME BEFORE INITIALIZING MAP
applyTheme(getSavedTheme());


// ==========================================
// 2. WEATHER INFORMATION
// ==========================================

function getWeatherInfo(code) {

    if (code === 0) {
        return {
            description: "Clear sky",
            icon: "sun"
        };
    }

    if (code <= 2) {
        return {
            description: "Partly cloudy",
            icon: "cloud-sun"
        };
    }

    if (code === 3) {
        return {
            description: "Overcast",
            icon: "cloud"
        };
    }

    if (code <= 48) {
        return {
            description: "Foggy",
            icon: "fog"
        };
    }

    if (code <= 57) {
        return {
            description: "Drizzle",
            icon: "rain"
        };
    }

    if (code <= 67) {
        return {
            description: "Rain",
            icon: "rain"
        };
    }

    if (code <= 77) {
        return {
            description: "Snow",
            icon: "snow"
        };
    }

    if (code <= 82) {
        return {
            description: "Rain showers",
            icon: "rain"
        };
    }

    if (code <= 86) {
        return {
            description: "Snow showers",
            icon: "snow"
        };
    }

    return {
        description: "Thunderstorm",
        icon: "storm"
    };

}


// ==========================================
// 3. WEATHER ILLUSTRATIONS
// ==========================================

function weatherSVG(type) {

    const drawings = {

        sun: `
            <circle cx="50" cy="50" r="18"/>
            <path d="
                M50 5V20 M50 80V95
                M5 50H20 M80 50H95
                M18 18L29 29 M71 71L82 82
                M82 18L71 29 M29 71L18 82
            "/>
        `,

        cloud: `
            <path d="
                M25 70H75
                C88 70 92 51 79 45
                C76 20 40 17 30 43
                C10 42 7 70 25 70Z
            "/>
        `,

        "cloud-sun": `
            <circle cx="65" cy="30" r="14"/>
            <path d="
                M65 5V12 M65 48V53
                M40 30H47 M83 30H90
                M48 13L53 18 M77 42L82 47
            "/>
            <path d="
                M20 76H75
                C91 76 93 55 78 50
                C74 31 43 31 34 51
                C12 46 5 76 20 76Z
            "/>
        `,

        rain: `
            <path d="
                M20 57H75
                C90 57 90 38 77 32
                C70 9 37 10 30 32
                C10 29 5 57 20 57Z
            "/>
            <path d="
                M35 68L30 82
                M55 68L50 82
                M75 68L70 82
            "/>
        `,

        fog: `
            <path d="
                M20 42H80
                M12 57H88
                M25 72H75
            "/>
            <path d="M28 30C32 14 57 13 66 28"/>
        `,

        snow: `
            <path d="
                M20 45H80
                C90 45 90 30 78 25
                C70 7 40 8 30 26
                C12 23 7 45 20 45Z
            "/>
            <path d="
                M35 60V78 M27 69H43
                M29 63L41 75 M41 63L29 75
                M65 60V78 M57 69H73
                M59 63L71 75 M71 63L59 75
            "/>
        `,

        storm: `
            <path d="
                M20 45H80
                C90 45 90 27 77 23
                C70 5 40 7 30 25
                C12 23 7 45 20 45Z
            "/>
            <path d="M55 50L38 70H51L44 90L67 62H53Z"/>
        `

    };

    return `
        <svg viewBox="0 0 100 100"
             fill="none"
             stroke="currentColor"
             stroke-width="4"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            ${drawings[type] || drawings.cloud}

        </svg>
    `;

}


// ==========================================
// 4. DATE
// ==========================================

function updateDate() {

    $("#current-date").textContent =
        new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }).toUpperCase();

}


// ==========================================
// 5. TEMPERATURE CHART
// ==========================================

function displayChart(data) {

    const currentIndex = Math.max(
        0,
        data.hourly.time.findIndex(time =>
            time.slice(0, 13) ===
            data.current.time.slice(0, 13)
        )
    );

    const times = data.hourly.time.slice(
        currentIndex,
        currentIndex + 24
    );

    const temperatures = data.hourly.temperature_2m.slice(
        currentIndex,
        currentIndex + 24
    );

    const labels = times.map(time => {

        return new Date(time).toLocaleTimeString(
            "en-US",
            {
                hour: "numeric",
                hour12: true
            }
        );

    });

    $("#chart-current-temp").textContent =
        `${Math.round(data.current.temperature_2m)}°`;

    const canvas = $("#temperature-chart");

    if (!canvas || typeof Chart === "undefined") {

        console.error("Chart.js unavailable.");

        return;

    }

    if (temperatureChart) {
        temperatureChart.destroy();
    }

    const isDark =
        document.documentElement.dataset.theme === "dark";

    const gridColor = isDark
        ? "#393632"
        : "#dedbd2";

    const textColor = isDark
        ? "#99958d"
        : "#77746d";

    temperatureChart = new Chart(canvas, {

        type: "line",

        data: {

            labels,

            datasets: [{

                label: "Temperature",

                data: temperatures,

                borderColor: "#F05223",

                backgroundColor:
                    "rgba(240, 82, 35, 0.10)",

                borderWidth: 2,

                fill: true,

                tension: 0.35,

                pointRadius: 0,

                pointHoverRadius: 5,

                pointHoverBackgroundColor: "#F05223"

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {

                legend: {
                    display: false
                },

                tooltip: {

                    backgroundColor: isDark
                        ? "#292929"
                        : "#191919",

                    titleColor: "#ffffff",

                    bodyColor: "#F05223",

                    padding: 10,

                    callbacks: {

                        label: context =>
                            `${context.parsed.y}°C`

                    }

                }

            },

            scales: {

                x: {

                    grid: {
                        display: false
                    },

                    ticks: {

                        color: textColor,

                        maxTicksLimit: 6,

                        font: {
                            size: 9
                        }

                    },

                    border: {
                        display: false
                    }

                },

                y: {

                    grid: {
                        color: gridColor
                    },

                    ticks: {

                        color: textColor,

                        font: {
                            size: 9
                        },

                        callback: value => `${value}°`

                    },

                    border: {
                        display: false
                    }

                }

            }

        }

    });

}


// ==========================================
// 6. HOURLY FORECAST
// ==========================================

function displayHourly(data) {

    const container = $("#hourly-list");

    container.innerHTML = "";

    const currentTime = data.current.time.slice(0, 13);

    const startIndex = Math.max(
        0,
        data.hourly.time.findIndex(time =>
            time.slice(0, 13) === currentTime
        )
    );

    for (let i = 0; i < 24; i += 4) {

        const index = startIndex + i;

        if (index >= data.hourly.time.length) {
            break;
        }

        const info = getWeatherInfo(
            data.hourly.weather_code[index]
        );

        const time = new Date(data.hourly.time[index])
            .toLocaleTimeString("en-US", {
                hour: "numeric",
                hour12: true
            });

        const item = document.createElement("div");

        item.className = "hour-item";

        item.innerHTML = `
            <p>${time}</p>

            <div class="hour-icon">
                ${weatherSVG(info.icon)}
            </div>

            <h4>
                ${Math.round(
                    data.hourly.temperature_2m[index]
                )}°
            </h4>
        `;

        container.appendChild(item);

    }

}


// ==========================================
// 7. WEEKLY FORECAST
// ==========================================

function displayWeekly(data) {

    const container = $("#weekly-list");

    container.innerHTML = "";

    data.daily.time.forEach((date, index) => {

        const info = getWeatherInfo(
            data.daily.weather_code[index]
        );

        const day = index === 0
            ? "TODAY"
            : new Date(date + "T12:00:00")
                .toLocaleDateString("en-US", {
                    weekday: "short"
                }).toUpperCase();

        const item = document.createElement("div");

        item.className = "day-row";

        item.innerHTML = `
            <p>${day}</p>

            <span class="day-icon">
                ${weatherSVG(info.icon)}
            </span>

            <span class="day-description">
                ${info.description}
            </span>

            <strong>
                ${Math.round(
                    data.daily.temperature_2m_max[index]
                )}° /
                ${Math.round(
                    data.daily.temperature_2m_min[index]
                )}°
            </strong>
        `;

        container.appendChild(item);

    });

}


// ==========================================
// 8. SHARED WEATHER RENDERER
// ==========================================

function renderWeatherData(data, location) {

    const current = data.current;

    const info = getWeatherInfo(current.weather_code);


    // TEMPERATURE

    $("#temperature").textContent =
        `${Math.round(current.temperature_2m)}°`;

    $("#weather-description").textContent =
        info.description.toUpperCase();

    $("#weather-icon").innerHTML =
        weatherSVG(info.icon);


    // METRICS

    $("#humidity").textContent =
        `${current.relative_humidity_2m}%`;

    $("#wind-speed").textContent =
        current.wind_speed_10m.toFixed(1);

    $("#precipitation").textContent =
        `${current.precipitation} mm`;


    // LOCATION

    $("#city-name").textContent = location.name;

    $("#country-name").textContent =
        location.country.toUpperCase();

    $("#feels-like").textContent =
        `${Math.round(current.apparent_temperature)}°C`;

    $("#day-status").textContent =
        current.is_day ? "DAY" : "NIGHT";


    // CONDITIONS

    $("#condition-art").innerHTML =
        weatherSVG(info.icon);

    $("#condition-title").textContent =
        info.description;

    $("#condition-subtitle").textContent =
        current.is_day
            ? "Daytime observation"
            : "Nighttime observation";


    // FORECASTS

    displayChart(data);

    displayHourly(data);

    displayWeekly(data);


    // ACTIVE LOCATION

    currentLocation = {
        name: location.name,
        country: location.country,
        latitude: Number(location.latitude),
        longitude: Number(location.longitude)
    };


    // MAP

    updateMapMarkers(true);

}


// ==========================================
// 9. WEATHER API
// ==========================================

async function getWeather(city) {

    if (requestController) {
        requestController.abort();
    }

    const controller = new AbortController();

    requestController = controller;

    const signal = controller.signal;

    try {

        message.textContent = "SEARCHING LOCATION...";

        searchButton.disabled = true;

        searchButton.textContent = "LOADING...";


        // GEOCODING

        const locationURL =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const locationResponse = await fetch(
            locationURL,
            { signal }
        );

        if (!locationResponse.ok) {
            throw new Error("Location search failed.");
        }

        const locationData = await locationResponse.json();

        if (!locationData.results?.length) {
            throw new Error("City not found. Try another city.");
        }

        const location = locationData.results[0];


        // WEATHER

        message.textContent = "RETRIEVING WEATHER DATA...";

        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7`;

        const weatherResponse = await fetch(
            weatherURL,
            { signal }
        );

        if (!weatherResponse.ok) {
            throw new Error("Weather service unavailable.");
        }

        const data = await weatherResponse.json();

        if (!data.current || !data.hourly || !data.daily) {
            throw new Error("Incomplete weather data.");
        }


        // DISPLAY

        renderWeatherData(data, location);

        cityInput.value = location.name;

        message.textContent =
            `UPDATED / ${new Date().toLocaleTimeString()}`;

    } catch (error) {

        if (error.name === "AbortError") {
            return;
        }

        message.textContent =
            `ERROR / ${error.message}`;

        console.error("Weather error:", error);

    } finally {

        if (requestController === controller) {

            searchButton.disabled = false;

            searchButton.textContent = "SEARCH ↗";

            requestController = null;

        }

    }

}


// ==========================================
// 10. COORDINATE WEATHER
// ==========================================

async function getWeatherByCoordinates(latitude, longitude) {

    if (requestController) {
        requestController.abort();
    }

    const controller = new AbortController();

    requestController = controller;

    const signal = controller.signal;

    try {

        message.textContent =
            "ANALYZING SELECTED COORDINATES...";

        searchButton.disabled = true;

        searchButton.textContent = "LOADING...";


        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7`;

        const response = await fetch(weatherURL, {
            signal
        });

        if (!response.ok) {
            throw new Error("Could not retrieve weather data.");
        }

        const data = await response.json();

        if (!data.current || !data.hourly || !data.daily) {
            throw new Error("Incomplete weather data.");
        }

        const location = {

            name: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,

            country: "MAP LOCATION",

            latitude,

            longitude

        };


        renderWeatherData(data, location);

        cityInput.value = location.name;

        message.textContent =
            `MAP LOCATION UPDATED / ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;

    } catch (error) {

        if (error.name === "AbortError") {
            return;
        }

        message.textContent =
            `ERROR / ${error.message}`;

        console.error("Map weather error:", error);

    } finally {

        if (requestController === controller) {

            searchButton.disabled = false;

            searchButton.textContent = "SEARCH ↗";

            requestController = null;

        }

    }

}


// ==========================================
// 11. SEARCH EVENTS
// ==========================================

searchButton.addEventListener("click", () => {

    const city = cityInput.value.trim();

    if (!city) {

        message.textContent = "PLEASE ENTER A CITY.";

        return;

    }

    getWeather(city);

});


cityInput.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        searchButton.click();
    }

});


// ==========================================
// 12. FAVOURITE LOCATIONS
// ==========================================

let favorites = [];

try {

    const saved = JSON.parse(
        localStorage.getItem("atmospheric-favorites") || "[]"
    );

    if (Array.isArray(saved)) {

        favorites = saved.filter(location =>
            location &&
            typeof location.name === "string" &&
            typeof location.country === "string" &&
            Number.isFinite(Number(location.latitude)) &&
            Number.isFinite(Number(location.longitude))
        );

    }

} catch (error) {

    console.error("Could not load favorites:", error);

}


function saveFavorites() {

    try {

        localStorage.setItem(
            "atmospheric-favorites",
            JSON.stringify(favorites)
        );

    } catch (error) {

        console.error("Could not save favorites:", error);

        message.textContent = "COULD NOT SAVE LOCATIONS.";

    }

}


function renderFavorites() {

    const container = $("#favorites-list");

    container.innerHTML = "";

    if (favorites.length === 0) {

        const empty = document.createElement("p");

        empty.className = "favorites-empty";

        empty.textContent = "No saved locations yet.";

        container.appendChild(empty);

        updateMapMarkers();

        return;

    }


    favorites.forEach((location, index) => {

        const item = document.createElement("div");

        item.className = "favorite-item";


        const name = document.createElement("span");

        name.className = "favorite-city";

        name.textContent =
            `${location.name}, ${location.country}`;


        const actions = document.createElement("div");

        actions.className = "favorite-actions";


        const open = document.createElement("button");

        open.textContent = "OPEN ↗";

        open.addEventListener("click", () => {

            cityInput.value = location.name;

            getWeather(location.name);

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        });


        const remove = document.createElement("button");

        remove.textContent = "REMOVE";

        remove.className = "remove-favorite";

        remove.addEventListener("click", () => {

            favorites.splice(index, 1);

            saveFavorites();

            renderFavorites();

            message.textContent = "LOCATION REMOVED.";

        });


        actions.append(open, remove);

        item.append(name, actions);

        container.appendChild(item);

    });

    updateMapMarkers();

}


// SAVE CURRENT LOCATION

$("#add-favorite-btn").addEventListener("click", () => {

    if (!currentLocation) {

        message.textContent =
            "NO CURRENT LOCATION TO SAVE.";

        return;

    }

    const exists = favorites.some(location =>

        location.name === currentLocation.name &&
        location.country === currentLocation.country

    );

    if (exists) {

        message.textContent =
            "LOCATION ALREADY SAVED.";

        return;

    }

    favorites.push({ ...currentLocation });

    saveFavorites();

    renderFavorites();

    message.textContent = "LOCATION SAVED.";

});


// ==========================================
// 13. INTERACTIVE WORLD MAP
// ==========================================

function initializeMap() {

    if (typeof L === "undefined") {

        console.error("Leaflet failed to load.");

        $("#weather-map").textContent =
            "Map unavailable. Check your internet connection.";

        return;

    }


    weatherMap = L.map("weather-map", {

        center: [15, 0],

        zoom: 2,

        minZoom: 2,

        maxZoom: 12,

        worldCopyJump: true

    });


    // INITIAL TILE THEME

    const initialTheme =
        document.documentElement.dataset.theme;

    const tileURL = initialTheme === "dark"
        ? darkMapTiles
        : lightMapTiles;


    mapTileLayer = L.tileLayer(tileURL, {

        maxZoom: 19,

        attribution:
            '&copy; OpenStreetMap contributors'

    }).addTo(weatherMap);


    // MARKER LAYER

    mapMarkers = L.layerGroup().addTo(weatherMap);


    // CLICK MAP TO GET WEATHER

    weatherMap.on("click", event => {

        const latitude = event.latlng.lat;

        const longitude = event.latlng.lng;

        getWeatherByCoordinates(latitude, longitude);

    });

}


// ESCAPE HTML

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({

        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"

    })[char]);

}


// CREATE MARKER

function createMapMarker(location, type) {

    if (!weatherMap || !mapMarkers) {
        return;
    }

    const isCurrent = type === "current";

    const marker = L.circleMarker(

        [
            location.latitude,
            location.longitude
        ],

        {

            radius: isCurrent ? 10 : 7,

            color: "#191919",

            weight: isCurrent ? 3 : 2,

            fillColor: isCurrent
                ? "#F05223"
                : "#77746D",

            fillOpacity: 1

        }

    );


    marker.bindPopup(`

        <strong>${escapeHTML(location.name)}</strong>

        <br>

        ${escapeHTML(location.country)}

        <br>

        <span style="color:${isCurrent ? "#F05223" : "#77746D"}">

            ${isCurrent ? "CURRENT LOCATION" : "SAVED LOCATION"}

        </span>

    `);


    mapMarkers.addLayer(marker);

}


// UPDATE MARKERS

function updateMapMarkers(focusCurrent = false) {

    if (!weatherMap || !mapMarkers) {
        return;
    }

    mapMarkers.clearLayers();


    if (currentLocation) {

        createMapMarker(currentLocation, "current");

        if (focusCurrent) {

            weatherMap.setView(

                [
                    currentLocation.latitude,
                    currentLocation.longitude
                ],

                6,

                { animate: true }

            );

        }

    }


    favorites.forEach(location => {

        createMapMarker(location, "favorite");

    });

}


// ==========================================
// 14. INITIALIZE APPLICATION
// ==========================================

updateDate();

initializeMap();

renderFavorites();

getWeather("Jakarta");
