// --- DOM Elements ---
const fromCurrency = document.getElementById("fromCurrency");
const toCurrency = document.getElementById("toCurrency");
const amount = document.getElementById("amount");
const resultEl = document.getElementById("result");
const historyEl = document.getElementById("history");

const trendFrom = document.getElementById("trendFrom");
const trendTo = document.getElementById("trendTo");

// --- History and Chart Variables ---
let history = JSON.parse(localStorage.getItem("currencyHistory")) || [];
const currencies = ["USD", "EUR", "GBP", "JPY", "PKR", "AUD", "CAD", "INR"];
let conversionChart, trendChart;

// --- Mock data for testing ---
const mockRates = {
    "USD": { "PKR": 278.5, "EUR": 0.92, "GBP": 0.79, "JPY": 148.5, "AUD": 1.52, "CAD": 1.35, "INR": 83.2 },
    "EUR": { "USD": 1.09, "PKR": 302.1, "GBP": 0.86, "JPY": 160.0, "AUD": 1.65, "CAD": 1.47, "INR": 90.5 },
    "GBP": { "USD": 1.27, "PKR": 352.8, "EUR": 1.16, "JPY": 188.0, "AUD": 1.93, "CAD": 1.71, "INR": 105.0 },
    "PKR": { "USD": 0.0036, "EUR": 0.0033, "GBP": 0.0028, "JPY": 0.53, "AUD": 0.0055, "CAD": 0.0049, "INR": 0.30 },
    "JPY": { "USD": 0.0067, "EUR": 0.0062, "GBP": 0.0053, "PKR": 1.88, "AUD": 0.0102, "CAD": 0.0091, "INR": 0.56 },
    "AUD": { "USD": 0.66, "EUR": 0.61, "GBP": 0.52, "PKR": 182.0, "JPY": 98.0, "CAD": 0.89, "INR": 54.7 },
    "CAD": { "USD": 0.74, "EUR": 0.68, "GBP": 0.58, "PKR": 206.0, "JPY": 110.0, "AUD": 1.12, "INR": 61.6 },
    "INR": { "USD": 0.012, "EUR": 0.011, "GBP": 0.0095, "PKR": 3.35, "JPY": 1.79, "AUD": 0.0183, "CAD": 0.0162 }
};

// --- Populate dropdowns ---
function populateDropdowns() {
    currencies.forEach(cur => {
        // From currency dropdowns
        [fromCurrency, trendFrom].forEach(sel => {
            if (!Array.from(sel.options).some(opt => opt.value === cur)) {
                const opt = document.createElement("option");
                opt.value = cur;
                opt.textContent = cur;
                sel.appendChild(opt);
            }
        });
        
        // To currency dropdowns
        [toCurrency, trendTo].forEach(sel => {
            if (!Array.from(sel.options).some(opt => opt.value === cur)) {
                const opt = document.createElement("option");
                opt.value = cur;
                opt.textContent = cur;
                sel.appendChild(opt);
            }
        });
    });
}

// --- Initialize the app ---
function initApp() {
    populateDropdowns();
    
    // Set default values
    fromCurrency.value = "USD";
    toCurrency.value = "PKR";
    trendFrom.value = "USD";
    trendTo.value = "PKR";
    
    // Load and render
    renderHistory();
    renderConversionChart();
    
    // Fetch initial trend
    setTimeout(fetchTrend, 1000);
}

// --- Get exchange rate (API with fallback) ---
async function getExchangeRate(from, to) {
    try {
        const response = await fetch(`https://api.exchangerate.host/latest?base=${from}&symbols=${to}`);
        
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        
        const data = await response.json();
        
        if (data.success && data.rates && data.rates[to]) {
            return { rate: data.rates[to], source: 'api' };
        }
    } catch (error) {
        console.warn("API failed, using mock data:", error);
    }
    
    // Fallback to mock data
    if (mockRates[from] && mockRates[from][to]) {
        return { rate: mockRates[from][to], source: 'mock' };
    }
    
    // Calculate via USD if direct rate not available
    if (from !== "USD" && to !== "USD") {
        const fromToUSD = mockRates[from]?.USD || (1 / (mockRates.USD?.[from] || 1));
        const usdToTo = mockRates.USD?.[to] || 1;
        return { rate: fromToUSD * usdToTo, source: 'calculated' };
    }
    
    return { rate: 1, source: 'default' };
}

// --- Convert Currency Function ---
async function convertCurrency() {
    const amt = parseFloat(amount.value);
    if (!amt || amt <= 0 || isNaN(amt)) {
        resultEl.textContent = "Enter a valid amount greater than 0";
        resultEl.style.color = "#ef4444";
        return;
    }

    const from = fromCurrency.value;
    const to = toCurrency.value;
    
    if (from === to) {
        resultEl.textContent = "Please select different currencies";
        resultEl.style.color = "#f59e0b";
        return;
    }

    // Show loading
    resultEl.textContent = "Converting...";
    resultEl.style.color = "#facc15";
    
    try {
        const { rate, source } = await getExchangeRate(from, to);
        const converted = (amt * rate).toFixed(2);
        
        // Update result
        let resultText = `${amt} ${from} = ${converted} ${to}`;
        if (source !== 'api') {
            resultText += ` (Using ${source} data - Rate: 1 ${from} = ${rate.toFixed(4)} ${to})`;
            resultEl.style.color = "#f59e0b";
        } else {
            resultText += ` (Rate: 1 ${from} = ${rate.toFixed(4)} ${to})`;
            resultEl.style.color = "#22c55e";
        }
        
        resultEl.textContent = resultText;
        
        // Save to history
        const entry = {
            id: Date.now(),
            amount: amt,
            from: from,
            to: to,
            rate: rate,
            converted: parseFloat(converted),
            date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: Date.now(),
            source: source
        };
        
        history.unshift(entry);
        
        // Keep only last 7 conversions
        if (history.length > 7) {
            history = history.slice(0, 7);
        }
        
        // Save to localStorage
        localStorage.setItem("currencyHistory", JSON.stringify(history));
        
        // Update UI
        renderHistory();
        renderConversionChart();
        
    } catch (error) {
        console.error("Conversion error:", error);
        resultEl.textContent = "Conversion failed. Please try again.";
        resultEl.style.color = "#ef4444";
    }
}

// --- Render History List ---
function renderHistory() {
    historyEl.innerHTML = "";
    
    if (history.length === 0) {
        const li = document.createElement("li");
        li.innerHTML = `
            <div class="history-item info-message">
                No conversion history yet. Enter an amount and click Convert!
            </div>
        `;
        historyEl.appendChild(li);
        return;
    }
    
    history.forEach((entry, index) => {
        const li = document.createElement("li");
        const isMock = entry.source !== 'api';
        
        li.innerHTML = `
            <div class="history-item">
                <div class="history-main">
                    <strong>${entry.amount} ${entry.from} → ${entry.converted.toFixed(2)} ${entry.to}</strong>
                    ${isMock ? '<span style="color: #f59e0b; font-size: 0.8em; margin-left: 8px;">(Mock)</span>' : ''}
                </div>
                <div class="history-details">
                    <small>Rate: 1 ${entry.from} = ${entry.rate.toFixed(4)} ${entry.to}</small>
                    <small>${entry.date}</small>
                </div>
            </div>
        `;
        
        // Color coding for history items
        if (index === 0) {
            li.querySelector('.history-item').style.borderLeftColor = '#22c55e';
        } else if (isMock) {
            li.querySelector('.history-item').style.borderLeftColor = '#f59e0b';
        }
        
        historyEl.appendChild(li);
    });
}

// --- Render Conversion Chart ---
function renderConversionChart() {
    const canvas = document.getElementById('conversionChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Destroy existing chart
    if (conversionChart) {
        conversionChart.destroy();
    }
    
    if (history.length === 0) {
        // Create empty chart
        conversionChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['No data'],
                datasets: [{
                    data: [0],
                    borderColor: '#475569',
                    backgroundColor: 'rgba(71, 85, 105, 0.1)',
                    borderDash: [5, 5],
                    pointRadius: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: false }
                },
                scales: {
                    y: { display: false },
                    x: { display: false }
                }
            }
        });
        return;
    }
    
    // Prepare chart data
    const labels = history.map(entry => 
        `${entry.amount} ${entry.from}`
    ).reverse();
    
    const dataValues = history.map(entry => entry.converted).reverse();
    
    // Create gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
    gradient.addColorStop(1, 'rgba(56, 189, 248, 0.1)');
    
    conversionChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Converted Amount',
                data: dataValues,
                backgroundColor: gradient,
                borderColor: '#38bdf8',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointRadius: 6,
                pointBackgroundColor: '#38bdf8',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2,
                pointHoverRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const entry = history[history.length - 1 - context.dataIndex];
                            return `${entry.converted.toFixed(2)} ${entry.to}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: {
                        color: '#94a3b8',
                        callback: function(value) {
                            return value.toLocaleString();
                        }
                    },
                    title: {
                        display: true,
                        text: 'Amount',
                        color: '#94a3b8'
                    }
                },
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    ticks: {
                        color: '#94a3b8',
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            }
        }
    });
}

// --- Fetch 7-Day Historical Trend ---
async function fetchTrend() {
    const from = trendFrom.value;
    const to = trendTo.value;
    
    if (from === to) {
        alert("Please select different currencies for trend comparison");
        return;
    }
    
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Show loading state
    if (trendChart) trendChart.destroy();
    
    // Create loading chart
    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Loading...'],
            datasets: [{
                data: [0],
                borderColor: '#facc15',
                backgroundColor: 'rgba(250, 204, 21, 0.1)',
                borderDash: [5, 5]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { display: false },
                x: { display: false }
            }
        }
    });
    
    try {
        // Generate dates for last 7 days
        const dates = [];
        const today = new Date();
        
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(today.getDate() - i);
            dates.push(date.toISOString().split('T')[0]);
        }
        
        let useMockData = false;
        const rates = [];
        const rateSources = [];
        
        // Try to fetch historical data from API
        try {
            const response = await fetch(`https://api.exchangerate.host/timeseries?start_date=${dates[0]}&end_date=${dates[dates.length-1]}&base=${from}&symbols=${to}`);
            const data = await response.json();
            
            if (data.rates) {
                dates.forEach(date => {
                    if (data.rates[date] && data.rates[date][to]) {
                        rates.push(data.rates[date][to]);
                        rateSources.push('api');
                    } else {
                        // Fallback to mock data for missing dates
                        const mockRate = getMockRate(from, to);
                        rates.push(mockRate);
                        rateSources.push('mock');
                        useMockData = true;
                    }
                });
            } else {
                throw new Error('No rates in API response');
            }
        } catch (apiError) {
            console.warn("Historical API failed, using mock data:", apiError);
            useMockData = true;
            
            // Generate mock trend data with some variation
            const baseRate = getMockRate(from, to);
            dates.forEach((date, index) => {
                // Add some realistic variation to mock data
                const variation = 0.95 + (Math.random() * 0.1);
                const trendFactor = 1 + (index * 0.01); // Slight upward trend
                rates.push(baseRate * variation * trendFactor);
                rateSources.push('mock');
            });
        }
        
        // Format dates for display
        const displayDates = dates.map(date => {
            const d = new Date(date);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        
        // Destroy loading chart and create actual trend chart
        if (trendChart) trendChart.destroy();
        
        const gradient = ctx.createLinearGradient(0, 0, 0, 300);
        gradient.addColorStop(0, 'rgba(250, 204, 21, 0.4)');
        gradient.addColorStop(1, 'rgba(250, 204, 21, 0.1)');
        
        trendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: displayDates,
                datasets: [{
                    label: `1 ${from} = ${to}`,
                    data: rates,
                    borderColor: '#facc15',
                    backgroundColor: gradient,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 6,
                    pointBackgroundColor: '#facc15',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: true,
                        labels: {
                            color: '#94a3b8',
                            font: { size: 12 }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const source = rateSources[context.dataIndex];
                                const sourceText = source === 'mock' ? ' (Mock)' : '';
                                return `1 ${from} = ${context.parsed.y.toFixed(4)} ${to}${sourceText}`;
                            }
                        }
                    },
                    ...(useMockData && {
                        title: {
                            display: true,
                            text: 'Using simulated trend data',
                            color: '#f59e0b',
                            font: { size: 12 }
                        }
                    })
                },
                scales: {
                    y: {
                        beginAtZero: false,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        },
                        ticks: {
                            color: '#94a3b8',
                            callback: function(value) {
                                return value.toFixed(2);
                            }
                        },
                        title: {
                            display: true,
                            text: `Exchange Rate (${to})`,
                            color: '#94a3b8',
                            font: { size: 12 }
                        }
                    },
                    x: {
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        },
                        ticks: {
                            color: '#94a3b8',
                            font: { size: 11 }
                        },
                        title: {
                            display: true,
                            text: 'Date',
                            color: '#94a3b8',
                            font: { size: 12 }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error("Trend fetch error:", error);
        
        // Create error chart
        if (trendChart) trendChart.destroy();
        
        // Generate simple mock data
        const mockDates = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const mockRates = Array.from({ length: 7 }, (_, i) => {
            const baseRate = getMockRate(from, to);
            return baseRate * (0.98 + (i * 0.005));
        });
        
        trendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: mockDates,
                datasets: [{
                    label: `1 ${from} → ${to} (Sample)`,
                    data: mockRates,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    borderWidth: 2,
                    tension: 0.3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: true,
                        labels: { color: '#94a3b8' }
                    },
                    title: {
                        display: true,
                        text: 'Using sample data (API unavailable)',
                        color: '#ef4444',
                        font: { size: 12 }
                    }
                }
            }
        });
    }
}

// --- Helper function to get mock rate ---
function getMockRate(from, to) {
    if (mockRates[from] && mockRates[from][to]) {
        return mockRates[from][to];
    }
    
    // Calculate via USD if direct rate not available
    if (from !== "USD" && to !== "USD") {
        const fromToUSD = mockRates[from]?.USD || (1 / (mockRates.USD?.[from] || 1));
        const usdToTo = mockRates.USD?.[to] || 1;
        return fromToUSD * usdToTo;
    }
    
    return 1;
}

// --- Clear History Function ---
function clearHistory() {
    if (confirm("Clear all conversion history?")) {
        history = [];
        localStorage.removeItem("currencyHistory");
        renderHistory();
        renderConversionChart();
    }
}

// --- Initialize when DOM is loaded ---
document.addEventListener('DOMContentLoaded', initApp);

// --- Auto-refresh trend when currency selection changes ---
trendFrom.addEventListener('change', fetchTrend);
trendTo.addEventListener('change', fetchTrend);