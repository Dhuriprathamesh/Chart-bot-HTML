// script.js - Updated with Sidebar Toggle Functionality

document.addEventListener("DOMContentLoaded", () => {
  // ===== DOM Elements =====
  // Existing elements
  const chatInput = document.getElementById("chat-input");
  const sendBtn = document.getElementById("send-btn");
  const chatMessages = document.getElementById("chat-messages");
  const chartSelection = document.getElementById("chart-selection");
  const historyList = document.getElementById("history-list");
  const newChartBtn = document.getElementById("new-chart-btn");
  const clearHistoryBtn = document.getElementById("clear-history");
  const chatClearBtn = document.getElementById("chat-clear");
  const themeToggle = document.getElementById("theme-toggle");
  const voiceBtn = document.getElementById("voice-btn");
  const loadingOverlay = document.getElementById("loading-overlay");
  const progressFill = document.getElementById("progress-fill");
  const progressText = document.getElementById("progress-text");
  const loadingMessage = document.getElementById("loading-message");
  const toast = document.getElementById("toast");
  const exportBtn = document.getElementById("export-btn");
  const exportModal = document.getElementById("export-modal");
  const exportModalClose = document.getElementById("export-modal-close");
  const exportCancel = document.getElementById("export-cancel");
  const exportConfirm = document.getElementById("export-confirm");
  const sqlExampleBtns = document.querySelectorAll(".sql-example-btn");
  const chartOptionBtns = document.querySelectorAll(".chart-option-btn");
  const fullscreenBtn = document.getElementById("fullscreen-btn");

  // NEW: Sidebar toggle elements
  const sidebarToggle = document.getElementById("sidebar-toggle");
  const showSidebarBtn = document.getElementById("show-sidebar-btn");

  // ===== App State =====
  let isListening = false;
  let recognition = null;
  let currentChart = null;
  let pendingData = null;
  let pendingQuery = "";
  const queryHistory = JSON.parse(localStorage.getItem("queryHistory")) || [];
  let sidebarHidden = localStorage.getItem("sidebarHidden") === "true";

  const LOADING_MESSAGES = [
    "Connecting to database",
    "Executing your SQL query...",
    "Processing query results...",
    "Preparing data for visualization...",
    "Ready to create your chart!",
  ];

  // ===== Initialize the app =====
  function init() {
    renderHistory();
    setupEventListeners();
    checkThemePreference();
    checkSidebarPreference();
  }

  // ===== Event Listeners =====
  function setupEventListeners() {
    // Existing event listeners
    if (sendBtn) sendBtn.addEventListener("click", sendMessage);
    if (chatInput) {
      chatInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendMessage();
        }
      });
      chatInput.addEventListener("input", function () {
        sendBtn.disabled = !this.value.trim();
      });
    }

    if (newChartBtn) newChartBtn.addEventListener("click", () => {
      clearChat();
      hideChartSelection();
    });

    if (clearHistoryBtn) clearHistoryBtn.addEventListener("click", clearHistory);
    if (chatClearBtn) chatClearBtn.addEventListener("click", clearChat);
    if (themeToggle) themeToggle.addEventListener("click", toggleTheme);
    if (voiceBtn) voiceBtn.addEventListener("click", toggleVoiceInput);
    if (fullscreenBtn) fullscreenBtn.addEventListener("click", toggleFullscreen);

    // SQL example buttons
    sqlExampleBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        const query = this.getAttribute("data-query");
        chatInput.value = query;
        chatInput.focus();
        sendMessage();
      });
    });

    // Chart option buttons
    chartOptionBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        const chartType = this.getAttribute("data-type");
        handleChartSelection(chartType);
      });
    });

    // Export modal
    if (exportBtn) exportBtn.addEventListener("click", showExportModal);
    if (exportModalClose) exportModalClose.addEventListener("click", hideExportModal);
    if (exportCancel) exportCancel.addEventListener("click", hideExportModal);
    if (exportConfirm) exportConfirm.addEventListener("click", exportChart);
    if (exportModal) {
      exportModal.addEventListener("click", (e) => {
        if (e.target === exportModal) hideExportModal();
      });
    }

    // NEW: Sidebar toggle event listeners
    if (sidebarToggle) sidebarToggle.addEventListener("click", hideSidebar);
    if (showSidebarBtn) showSidebarBtn.addEventListener("click", showSidebar);

    // Export options
    attachExportOptionListeners();

    // NEW: Window resize handler for chart resizing
    window.addEventListener('resize', handleWindowResize);
  }

  // ===== NEW: Sidebar Toggle Functions =====
  function hideSidebar() {
    document.body.classList.add("sidebar-hidden");
    localStorage.setItem("sidebarHidden", "true");
    showToast("Sidebar hidden", "info");
    if (sidebarToggle) {
      sidebarToggle.innerHTML = '<i class="fas fa-chevron-right"></i>';
    }
    setTimeout(() => {
      const charts = document.querySelectorAll('.js-plotly-plot');
      charts.forEach(chart => {
        Plotly.Plots.resize(chart);
      });
    }, 300);
  }

  function showSidebar() {
    document.body.classList.remove("sidebar-hidden");
    localStorage.setItem("sidebarHidden", "false");
    setTimeout(() => {
      if (sidebarToggle) {
        sidebarToggle.innerHTML = '<i class="fas fa-chevron-left"></i>';
      }
      setTimeout(() => {
        const charts = document.querySelectorAll('.js-plotly-plot');
        charts.forEach(chart => {
          Plotly.Plots.resize(chart);
        });
      }, 100);
    }, 300);
  }

  function checkSidebarPreference() {
    const preference = localStorage.getItem("sidebarHidden");
    if (preference === "true") {
      document.body.classList.add("sidebar-hidden");
      if (sidebarToggle) {
        sidebarToggle.innerHTML = '<i class="fas fa-chevron-right"></i>';
      }
    }
  }

  function resizeAllCharts() {
    const charts = document.querySelectorAll('.js-plotly-plot');
    charts.forEach(chart => {
      Plotly.Plots.resize(chart);
    });
  }

  function handleWindowResize() {
    // Debounce the resize events
    clearTimeout(window.resizingFinished);
    
    window.resizingFinished = setTimeout(() => {
      resizeAllCharts();
    }, 200);
  }

  function attachExportOptionListeners() {
    const exportOptions = document.querySelectorAll(".export-option")
    exportOptions.forEach((option) => {
      option.addEventListener("click", function () {
        exportOptions.forEach((opt) => opt.classList.remove("active"))
        this.classList.add("active")
      })
    })
  }

  // Check if message is SQL query
  function isSQLQuery(message) {
    const sqlKeywords = ["select", "insert", "update", "delete", "create", "drop", "alter", "show", "describe"]
    const messageLower = message.toLowerCase().trim()
    return sqlKeywords.some((keyword) => messageLower.startsWith(keyword))
  }

  // Enhanced message sending
  function sendMessage() {
    const message = chatInput.value.trim()
    if (!message) return

    addUserMessage(message)
    chatInput.value = ""
    sendBtn.disabled = true

    // Hide chart selection if visible
    hideChartSelection()

    // Process message
    processUserMessage(message)
  }

  // Enhanced message processing
  function processUserMessage(message) {
    showLoadingOverlay()
    addTypingIndicator()

    // Simulate processing with realistic delay
    let progress = 0
    let messageIndex = 0

    const progressInterval = setInterval(() => {
      progress += Math.floor(Math.random() * 15) + 5
      if (progress > 100) progress = 100

      updateLoadingProgress(progress)

      // Update loading message
      if (progress > messageIndex * 20 && messageIndex < LOADING_MESSAGES.length) {
        loadingMessage.textContent = LOADING_MESSAGES[messageIndex]
        messageIndex++
      }

      if (progress === 100) {
        clearInterval(progressInterval)

        setTimeout(() => {
          hideLoadingOverlay()
          removeTypingIndicator()

          // Send to backend
          sendToBackend(message)
        }, 800)
      }
    }, 200)
  }

  // Send message to Flask backend
  async function sendToBackend(message) {
    try {
      const response = await fetch("http://localhost:5000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: message }),
      })

      const result = await response.json()

      if (result.success) {
        if (result.type === "sql_result") {
          // SQL query executed successfully
          pendingData = result.data
          pendingQuery = result.query

          addBotMessage(result.message)
          showChartSelection()
          addToHistory(message, "sql")
        } else {
          // Regular chat response
          addBotMessage(result.message)
        }
      } else {
        addBotMessage(`❌ **Error:** ${result.error}`)
        showToast("Query failed", "error")
      }
    } catch (error) {
      console.error("Error:", error)
      addBotMessage(
        "❌ **Connection Error:** Could not connect to the database server. Please check if the Flask backend is running on http://localhost:5000",
      )
      showToast("Connection failed", "error")
    }
  }

  // Handle chart type selection
  async function handleChartSelection(chartType) {
    if (!pendingData) return

    showLoadingOverlay()
    addTypingIndicator()
    hideChartSelection()

    try {
      const response = await fetch("http://localhost:5000/api/create-chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: pendingData,
          chartType: chartType,
          query: pendingQuery,
        }),
      })

      const result = await response.json()

      hideLoadingOverlay()
      removeTypingIndicator()

      if (result.success) {
        addBotMessage(result.message)
        addChartToMessage(result.chart)
        addToHistory(`${chartType} chart`, "chart")
        showToast(`📊 ${chartType} chart created successfully!`, "success")
      } else {
        addBotMessage(`❌ **Chart Creation Failed:** ${result.error}`)
        showToast("Chart creation failed", "error")
      }

      // Clear pending data
      pendingData = null
      pendingQuery = ""
    } catch (error) {
      hideLoadingOverlay()
      removeTypingIndicator()
      console.error("Error:", error)
      addBotMessage("❌ **Error:** Failed to create chart. Please try again.")
      showToast("Chart creation error", "error")
    }
  }

  // Show/hide chart selection
  function showChartSelection() {
    if (chartSelection) {
      chartSelection.style.display = "block"
      chartSelection.scrollIntoView({ behavior: "smooth", block: "nearest" })
    }
  }

  function hideChartSelection() {
    if (chartSelection) {
      chartSelection.style.display = "none"
    }
  }

  // Enhanced message display functions
  function addUserMessage(text) {
    const messageDiv = document.createElement("div")
    messageDiv.classList.add("message", "user-message", "animate__animated", "animate__fadeInUp")
    messageDiv.innerHTML = `
          <div class="message-avatar">
              <i class="fas fa-user"></i>
          </div>
          <div class="message-content">
              <div class="message-bubble">
                  <p>${escapeHtml(text)}</p>
              </div>
              <div class="message-time">${getCurrentTime()}</div>
          </div>
      `
    chatMessages.appendChild(messageDiv)
    scrollToBottom()
  }

  function addBotMessage(text) {
    const messageDiv = document.createElement("div")
    messageDiv.classList.add("message", "bot-message", "animate__animated", "animate__fadeInUp")

    // Parse markdown-like formatting
    const formattedText = formatBotMessage(text)

    messageDiv.innerHTML = `
          <div class="message-avatar">
              <i class="fas fa-database"></i>
          </div>
          <div class="message-content">
              <div class="message-bubble">
                  ${formattedText}
              </div>
              <div class="message-time">${getCurrentTime()}</div>
          </div>
      `
    chatMessages.appendChild(messageDiv)
    scrollToBottom()
  }

  function formatBotMessage(text) {
    // Convert markdown-like formatting to HTML
    return text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/`(.*?)`/g, "<code>$1</code>")
      .replace(/\n/g, "<br>")
      .replace(/•/g, "&bull;")
  }

  function addChartToMessage(chartData) {
    const messageDiv = document.createElement("div")
    messageDiv.classList.add("message", "bot-message", "animate__animated", "animate__fadeInUp")

    const chartId = `chart-${Date.now()}`

    messageDiv.innerHTML = `
          <div class="message-avatar">
              <i class="fas fa-chart-bar"></i>
          </div>
          <div class="message-content">
              <div class="message-bubble">
                  <div class="chart-container-message">
                      <div class="chart-info-header">
                          <div class="chart-title-info">${chartData.title}</div>
                          <div class="chart-meta">${chartData.values.length} data points</div>
                      </div>
                      <div id="${chartId}" class="chart-display-small"></div>
                      <div class="chart-axis-info">
                          <div class="axis-label">
                              <i class="fas fa-arrows-alt-h"></i>
                              <span>X-Axis: ${getAxisLabel(chartData, "x")}</span>
                          </div>
                          <div class="axis-label">
                              <i class="fas fa-arrows-alt-v"></i>
                              <span>Y-Axis: ${getAxisLabel(chartData, "y")}</span>
                          </div>
                      </div>
                  </div>
              </div>
              <div class="message-time">${getCurrentTime()}</div>
          </div>
      `
    chatMessages.appendChild(messageDiv)

    // Render chart after DOM update
    setTimeout(() => {
      renderChart(chartData, chartId)
      currentChart = chartData
    }, 100)

    scrollToBottom()
  }

  function getAxisLabel(chartData, axis) {
    if (chartData.type === "pie") {
      return axis === "x" ? "Categories" : "Values"
    }

    // Try to infer axis labels from data structure
    if (pendingData && pendingData.length > 0) {
      const columns = Object.keys(pendingData[0])
      if (axis === "x") {
        // Find text/category column
        const textCol = columns.find(
          (col) =>
            typeof pendingData[0][col] === "string" ||
            col.toLowerCase().includes("name") ||
            col.toLowerCase().includes("category") ||
            col.toLowerCase().includes("month"),
        )
        return textCol || columns[0]
      } else {
        // Find numeric column
        const numCol = columns.find(
          (col) =>
            typeof pendingData[0][col] === "number" ||
            col.toLowerCase().includes("amount") ||
            col.toLowerCase().includes("value") ||
            col.toLowerCase().includes("count"),
        )
        return numCol || columns[1] || columns[0]
      }
    }

    return axis === "x" ? "Categories" : "Values"
  }

  function addTypingIndicator() {
    const typingDiv = document.createElement("div")
    typingDiv.classList.add("typing-indicator")
    typingDiv.id = "typing-indicator"
    typingDiv.innerHTML = `
          <div class="message-avatar">
              <i class="fas fa-database"></i>
          </div>
          <div class="typing-dots">
              <div class="typing-dot"></div>
              <div class="typing-dot"></div>
              <div class="typing-dot"></div>
          </div>
      `
    chatMessages.appendChild(typingDiv)
    scrollToBottom()
  }

  function removeTypingIndicator() {
    const typingIndicator = document.getElementById("typing-indicator")
    if (typingIndicator) {
      typingIndicator.remove()
    }
  }

  function getCurrentTime() {
    return new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight
  }

  function escapeHtml(text) {
    const div = document.createElement("div")
    div.textContent = text
    return div.innerHTML
  }

  // Enhanced chart rendering with smooth animations
  function renderChart(chartData, containerId) {
    const isDarkTheme = !document.body.classList.contains("light-theme")

    let data = {}
    let layout = {}

    // Create chart data based on type
    switch (chartData.type) {
      case "pie":
        data = {
          values: chartData.values,
          labels: chartData.labels,
          type: "pie",
          marker: {
            colors: chartData.colors,
            line: {
              color: isDarkTheme ? "#1e1e2d" : "#ffffff",
              width: 2,
            },
          },
          textinfo: "percent+label",
          textposition: "auto",
          hovertemplate: "<b>%{label}</b><br>Value: %{value}<br>Percentage: %{percent}<extra></extra>",
        }
        break

      case "bar":
        data = {
          x: chartData.labels,
          y: chartData.values,
          type: "bar",
          marker: {
            color: chartData.colors,
            line: {
              color: isDarkTheme ? "#1e1e2d" : "#ffffff",
              width: 1,
            },
          },
          hovertemplate: "<b>%{x}</b><br>Value: %{y}<extra></extra>",
        }
        break

      case "line":
        data = {
          x: chartData.labels,
          y: chartData.values,
          type: "scatter",
          mode: "lines+markers",
          line: {
            color: chartData.colors[0],
            width: 3,
            shape: "spline",
          },
          marker: {
            color: chartData.colors[0],
            size: 8,
            line: {
              color: isDarkTheme ? "#1e1e2d" : "#ffffff",
              width: 2,
            },
          },
          hovertemplate: "<b>%{x}</b><br>Value: %{y}<extra></extra>",
        }
        break

      case "scatter":
        data = {
          x: chartData.labels.map((_, i) => i + 1),
          y: chartData.values,
          type: "scatter",
          mode: "markers",
          marker: {
            color: chartData.colors[0],
            size: 10,
            line: {
              color: isDarkTheme ? "#1e1e2d" : "#ffffff",
              width: 2,
            },
          },
          hovertemplate: "<b>X: %{x}</b><br>Y: %{y}<extra></extra>",
        }
        break

      case "area":
        data = {
          x: chartData.labels,
          y: chartData.values,
          type: "scatter",
          mode: "lines",
          fill: "tozeroy",
          fillcolor: `${chartData.colors[0]}40`,
          line: {
            color: chartData.colors[0],
            width: 3,
            shape: "spline",
          },
          hovertemplate: "<b>%{x}</b><br>Value: %{y}<extra></extra>",
        }
        break
    }

    // Enhanced layout with proper axis labels
    layout = {
      margin: { t: 20, b: 40, l: 50, r: 20 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: {
        color: isDarkTheme ? "#e1e1ff" : "#2a2a3c",
        family: "Inter, sans-serif",
        size: 12,
      },
      showlegend: chartData.type === "pie",
      legend: {
        orientation: "h",
        x: 0,
        y: -0.2,
        bgcolor: "rgba(0,0,0,0)",
      },
      xaxis: {
        gridcolor: isDarkTheme ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
        showgrid: chartData.type !== "pie",
        zeroline: false,
        title: {
          text: getAxisLabel(chartData, "x"),
          font: { size: 11 },
        },
      },
      yaxis: {
        gridcolor: isDarkTheme ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
        showgrid: chartData.type !== "pie",
        zeroline: false,
        title: {
          text: getAxisLabel(chartData, "y"),
          font: { size: 11 },
        },
      },
      transition: {
        duration: 500,
        easing: "cubic-in-out",
      },
    }

    if (chartData.type === "pie") {
      delete layout.xaxis
      delete layout.yaxis
    }

    const config = {
      responsive: true,
      displayModeBar: false,
      staticPlot: false,
    }

    // Render with smooth animation
    window.Plotly.newPlot(containerId, [data], layout, config).then(() => {
      // Add smooth entrance animation
      window.Plotly.animate(
        containerId,
        {
          data: [data],
          traces: [0],
          layout: layout,
        },
        {
          transition: {
            duration: 800,
            easing: "cubic-in-out",
          },
          frame: {
            duration: 800,
          },
        },
      )
    })
  }

  // Loading overlay functions
  function showLoadingOverlay() {
    loadingOverlay.classList.add("active")
    progressFill.style.width = "0%"
    progressText.textContent = "0%"
  }

  function hideLoadingOverlay() {
    loadingOverlay.classList.remove("active")
    setTimeout(() => {
      progressFill.style.width = "0%"
      progressText.textContent = "0%"
    }, 300)
  }

  function updateLoadingProgress(percent) {
    progressFill.style.width = `${percent}%`
    progressText.textContent = `${percent}%`
  }

  // History management
  function addToHistory(query, type) {
    const newItem = {
      id: Date.now(),
      query: query.length > 40 ? query.substring(0, 40) + "..." : query,
      fullQuery: query,
      type: type,
      timestamp: new Date().toISOString(),
    }

    queryHistory.unshift(newItem)
    if (queryHistory.length > 10) queryHistory.pop()

    localStorage.setItem("queryHistory", JSON.stringify(queryHistory))
    renderHistory()
  }

  function renderHistory() {
    if (!historyList) return

    historyList.innerHTML = ""

    if (queryHistory.length === 0) {
      historyList.innerHTML = `
              <div class="empty-history">
                  <i class="fas fa-history"></i>
                  <span>No query history yet</span>
              </div>
          `
      return
    }

    queryHistory.forEach((item) => {
      const historyItem = document.createElement("div")
      historyItem.classList.add("history-item")
      historyItem.title = item.fullQuery
      historyItem.innerHTML = `
              <i class="fas fa-${getIconForType(item.type)}"></i>
              <span>${item.query}</span>
          `

      historyItem.addEventListener("click", () => {
        chatInput.value = item.fullQuery
        chatInput.focus()
      })

      historyList.appendChild(historyItem)
    })
  }

  function getIconForType(type) {
    const icons = {
      sql: "database",
      chart: "chart-bar",
    }
    return icons[type] || "database"
  }

  function clearHistory() {
    if (queryHistory.length === 0) return
    if (confirm("Are you sure you want to clear your query history?")) {
      queryHistory.length = 0
      localStorage.removeItem("queryHistory")
      renderHistory()
      showToast("History cleared successfully", "success")
    }
  }

  function clearChat() {
    if (chatMessages.children.length <= 1) return
    if (confirm("Are you sure you want to clear the conversation?")) {
      chatMessages.innerHTML = ""
      addBotMessage(
        "🚀 **Welcome back to ChartBot SQL AI!**\n\nI'm ready to help you execute SQL queries and create beautiful visualizations. What would you like to explore today?",
      )
      hideChartSelection()
      showToast("Conversation cleared", "success")
    }
  }

  // Theme management
  function toggleTheme() {
    // Add loading state to button
    themeToggle.style.opacity = "0.5";
    themeToggle.style.pointerEvents = "none";
    
    // Add transition class to body for smooth change
    document.body.classList.add("theme-transition");
    
    // Toggle the theme class
    document.body.classList.toggle("light-theme");
    const isLight = document.body.classList.contains("light-theme");
    
    // Smooth icon transition
    themeToggle.style.transform = "scale(0.8)";
    
    setTimeout(() => {
      // Update icon
      themeToggle.innerHTML = isLight ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
      themeToggle.style.transform = "scale(1)";
      
      // Save preference
      localStorage.setItem("themePreference", isLight ? "light" : "dark");
      
      // Re-render charts with new theme
      setTimeout(() => {
        const chartContainers = document.querySelectorAll('[id^="chart-"]');
        chartContainers.forEach(container => {
          if (container.id !== "chart-welcome") {
            const chart = document.getElementById(container.id);
            if (chart && chart.data) {
              Plotly.react(container.id, chart.data, chart.layout);
            }
          }
        });
      }, 300);
      
      // Remove loading state
      themeToggle.style.opacity = "1";
      themeToggle.style.pointerEvents = "auto";
      
      // Remove transition class after animation completes
      setTimeout(() => {
        document.body.classList.remove("theme-transition");
      }, 500);
      
      // Show notification
      showToast(`Switched to ${isLight ? "light" : "dark"} mode`, "success");
    }, 150);
  }

  function checkThemePreference() {
    const preference = localStorage.getItem("themePreference");
    if (preference === "light") {
      document.body.classList.add("light-theme");
      if (themeToggle) {
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
      }
    }
  }

  // Voice input
  function toggleVoiceInput() {
    if (!("webkitSpeechRecognition" in window)) {
      showToast("Voice recognition not supported in your browser", "error")
      return
    }

    if (isListening) {
      stopVoiceRecognition()
    } else {
      startVoiceRecognition()
    }
  }

  function startVoiceRecognition() {
    recognition = new window.webkitSpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = "en-US"

    recognition.onstart = () => {
      isListening = true
      voiceBtn.classList.add("listening")
      showToast("🎤 Listening... Speak your SQL query", "info")
    }

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      chatInput.value = transcript
      chatInput.focus()
      voiceBtn.classList.remove("listening")
      isListening = false
      showToast("Voice input captured successfully", "success")
    }

    recognition.onerror = (event) => {
      console.error("Speech recognition error", event.error)
      voiceBtn.classList.remove("listening")
      isListening = false
      showToast(`Voice recognition error: ${event.error}`, "error")
    }

    recognition.onend = () => {
      if (isListening) {
        voiceBtn.classList.remove("listening")
        isListening = false
      }
    }

    recognition.start()
  }

  function stopVoiceRecognition() {
    if (recognition) {
      recognition.stop()
    }
    voiceBtn.classList.remove("listening")
    isListening = false
  }

  // Fullscreen toggle
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        showToast("Error attempting to enable fullscreen", "error")
      })
    } else {
      document.exitFullscreen()
    }
  }

  // Toast notifications
  function showToast(message, type = "info") {
    const icons = {
      info: "info-circle",
      success: "check-circle",
      error: "exclamation-circle",
      warning: "exclamation-triangle",
    }

    toast.innerHTML = `
          <i class="fas fa-${icons[type]}"></i>
          <span>${message}</span>
      `
    toast.className = `toast ${type}`
    toast.classList.add("show")

    setTimeout(() => {
      toast.classList.remove("show")
    }, 4000)
  }

  // Export functionality
  function showExportModal() {
    if (!currentChart) {
      showToast("No chart to export. Create a visualization first!", "warning")
      return
    }
    exportModal.classList.add("active")
  }

  function hideExportModal() {
    exportModal.classList.remove("active")
  }

  function exportChart() {
    if (!currentChart) {
      showToast("No chart to export", "error")
      return
    }

    const selectedOption = document.querySelector(".export-option.active")
    if (!selectedOption) {
      showToast("Please select a format to export", "warning")
      return
    }

    const format = selectedOption.getAttribute("data-format") || "png"
    const width = Number.parseInt(document.getElementById("export-width").value) || 800
    const height = Number.parseInt(document.getElementById("export-height").value) || 600
    const filename = document.getElementById("export-filename").value || "chartbot-sql-export"

    if (format === "json") {
      // Export chart data as JSON
      const exportData = {
        ...currentChart,
        exported_at: new Date().toISOString(),
        export_settings: { width, height, format },
      }
      const dataStr = JSON.stringify(exportData, null, 2)
      const dataBlob = new Blob([dataStr], { type: "application/json" })
      const url = URL.createObjectURL(dataBlob)
      const link = document.createElement("a")
      link.href = url
      link.download = `${filename}.json`
      link.click()
      URL.revokeObjectURL(url)
      showToast("Chart data exported as JSON", "success")
    } else {
      // Find the most recent chart container
      const chartContainers = document.querySelectorAll('[id^="chart-"]')
      const lastChart = chartContainers[chartContainers.length - 1]

      if (lastChart) {
        window.Plotly.downloadImage(lastChart.id, {
          format: format,
          width: width,
          height: height,
          filename: filename,
        })
          .then(() => {
            showToast(`Chart exported as ${format.toUpperCase()}`, "success")
          })
          .catch(() => {
            showToast("Export failed. Please try again.", "error")
          })
      }
    }

    hideExportModal()
  }

  // Fetch and render chat history for a given chat
  async function fetchAndRenderChatHistory(chatId) {
    const res = await fetch(`/api/chats/${chatId}/history`);
    const data = await res.json();
    const chatWindow = document.getElementById('chat-window');
    chatWindow.innerHTML = '';

    if (data.history) {
      data.history.forEach(entry => {
        if (entry.type === 'chart') {
          renderChartPreview(entry.chart_data, entry.timestamp);
        } else {
          renderMessage(entry.sender, entry.message, entry.response);
        }
      });
    }
  }

  function renderMessage(sender, message, response) {
    const chatWindow = document.getElementById('chat-window');
    // User message
    const userMsg = document.createElement('div');
    userMsg.className = 'chat-message user';
    userMsg.textContent = `${sender}: ${message}`;
    chatWindow.appendChild(userMsg);
    // Bot response
    if (response) {
      const botMsg = document.createElement('div');
      botMsg.className = 'chat-message bot';
      botMsg.textContent = `Bot: ${response}`;
      chatWindow.appendChild(botMsg);
    }
  }

  function renderChartPreview(chartData, timestamp) {
    const chatWindow = document.getElementById('chat-window');
    const chartDiv = document.createElement('div');
    chartDiv.className = 'chart-preview';
    chartDiv.textContent = `📊 Chart saved at ${timestamp}`;
    chartDiv.onclick = () => showFullChart(chartData);
    chatWindow.appendChild(chartDiv);
  }

  function showFullChart(chartData) {
    // Use Plotly to render the full chart in your main chart area
    Plotly.newPlot('main-chart-area', chartData.data, chartData.layout || {});
  }

  // Dynamically load chat list from backend
  async function loadChatList() {
    const res = await fetch('/api/chats');
    const chats = await res.json();
    const chatList = document.getElementById('chat-list');
    chatList.innerHTML = '';
    chats.forEach(chat => {
      const li = document.createElement('li');
      li.className = 'chat-list-item';
      li.dataset.chatId = chat.chat_id;
      li.textContent = chat.chat_name;
      li.onclick = () => fetchAndRenderChatHistory(chat.chat_id);
      chatList.appendChild(li);
    });
  }

  // Handle new chat creation and save current chart if needed
  async function onPlusClick(currentChatId, currentChartData) {
    if (currentChatId && currentChartData) {
      await fetch(`/api/chats/${currentChatId}/save-chart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chart_data: currentChartData })
      });
    }
    // Create new chat
    const res = await fetch('/api/chats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_name: 'New Chat' })
    });
    const newChat = await res.json();
    // Refresh UI for new chat
    fetchAndRenderChatHistory(newChat.chat_id);
    loadChatList();
    // Optionally clear chart area
    document.getElementById('main-chart-area').innerHTML = '';
  }

  // Attach event to new chat button after DOM loads
  document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('new-chat-btn').onclick = () => onPlusClick(window.currentChatId, window.currentChartData);
    loadChatList();
  });

  // Initialize the app
  init();
});

// Enhanced chart rendering with resize detection
function renderChart(chartData, containerId) {
  const isDarkTheme = !document.body.classList.contains("light-theme")

  // Wait for any ongoing transitions to complete
  const container = document.getElementById(containerId)
  if (!container) return

  // Check if container is visible and has dimensions
  const rect = container.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) {
    // Retry after a short delay if container isn't ready
    setTimeout(() => renderChart(chartData, containerId), 100)
    return
  }

  let data = {}
  let layout = {}

  // Create chart data based on type (existing logic)
  switch (chartData.type) {
    case "pie":
      data = {
        values: chartData.values,
        labels: chartData.labels,
        type: "pie",
        marker: {
          colors: chartData.colors,
          line: {
            color: isDarkTheme ? "#1e1e2d" : "#ffffff",
            width: 2,
          },
        },
        textinfo: "percent+label",
        textposition: "auto",
        hovertemplate: "<b>%{label}</b><br>Value: %{value}<br>Percentage: %{percent}<extra></extra>",
      }
      break

    case "bar":
      data = {
        x: chartData.labels,
        y: chartData.values,
        type: "bar",
        marker: {
          color: chartData.colors,
          line: {
            color: isDarkTheme ? "#1e1e2d" : "#ffffff",
            width: 1,
          },
        },
        hovertemplate: "<b>%{x}</b><br>Value: %{y}<extra></extra>",
      }
      break

    case "line":
      data = {
        x: chartData.labels,
        y: chartData.values,
        type: "scatter",
        mode: "lines+markers",
        line: {
          color: chartData.colors[0],
          width: 3,
          shape: "spline",
        },
        marker: {
          color: chartData.colors[0],
          size: 8,
          line: {
            color: isDarkTheme ? "#1e1e2d" : "#ffffff",
            width: 2,
          },
        },
        hovertemplate: "<b>%{x}</b><br>Value: %{y}<extra></extra>",
      }
      break

    case "scatter":
      data = {
        x: chartData.labels.map((_, i) => i + 1),
        y: chartData.values,
        type: "scatter",
        mode: "markers",
        marker: {
          color: chartData.colors[0],
          size: 10,
          line: {
            color: isDarkTheme ? "#1e1e2d" : "#ffffff",
            width: 2,
          },
        },
        hovertemplate: "<b>X: %{x}</b><br>Y: %{y}<extra></extra>",
      }
      break

    case "area":
      data = {
        x: chartData.labels,
        y: chartData.values,
        type: "scatter",
        mode: "lines",
        fill: "tozeroy",
        fillcolor: `${chartData.colors[0]}40`,
        line: {
          color: chartData.colors[0],
          width: 3,
          shape: "spline",
        },
        hovertemplate: "<b>%{x}</b><br>Value: %{y}<extra></extra>",
      }
      break
  }

  // Enhanced layout with responsive sizing
  layout = {
    margin: { t: 20, b: 40, l: 50, r: 20 },
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    font: {
      color: isDarkTheme ? "#e1e1ff" : "#2a2a3c",
      family: "Inter, sans-serif",
      size: 12,
    },
    showlegend: chartData.type === "pie",
    legend: {
      orientation: "h",
      x: 0,
      y: -0.2,
      bgcolor: "rgba(0,0,0,0)",
    },
    xaxis: {
      gridcolor: isDarkTheme ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
      showgrid: chartData.type !== "pie",
      zeroline: false,
      title: {
        text: chartData.labels ? "Categories" : "X-Axis",
        font: { size: 11 },
      },
    },
    yaxis: {
      gridcolor: isDarkTheme ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
      showgrid: chartData.type !== "pie",
      zeroline: false,
      title: {
        text: chartData.values ? "Values" : "Y-Axis",
        font: { size: 11 },
      },
    },
    transition: {
      duration: 500,
      easing: "cubic-in-out",
    },
    // Responsive sizing
    autosize: true,
  }

  if (chartData.type === "pie") {
    delete layout.xaxis
    delete layout.yaxis
  }

  const config = {
    responsive: true,
    displayModeBar: false,
    staticPlot: false,
  }

  // Enhanced rendering with smooth transitions
  window.Plotly.newPlot(containerId, [data], layout, config)
    .then(() => {
      // Add smooth entrance animation
      window.Plotly.animate(
        containerId,
        {
          data: [data],
          traces: [0],
          layout: layout,
        },
        {
          transition: {
            duration: 800,
            easing: "cubic-in-out",
          },
          frame: {
            duration: 800,
          },
        },
      )
    })
    .catch((error) => {
      console.warn("Chart rendering error:", error)
      // Retry once after a delay
      setTimeout(() => {
        try {
          window.Plotly.newPlot(containerId, [data], layout, config)
        } catch (retryError) {
          console.error("Chart retry failed:", retryError)
        }
      }, 500)
    })
}
