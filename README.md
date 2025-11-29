# EcoCart Advisor

**AI-Powered Sustainability Engagement Bot for Zoho SalesIQ**

EcoCart Advisor is a specialized Zoho SalesIQ bot designed to address the critical market gap in e-commerce: the absence of real-time carbon footprint transparency at the point of purchase. By proactively engaging sustainability-conscious shoppers with environmental impact data, personalized recommendations, and carbon offset options, EcoCart Advisor transforms the buying journey into an actionable sustainability experience.

---

## Key Features

### 1. Real-Time Carbon Footprint Calculator
- Calculates manufacturing and shipping emissions for each product
- Displays CO₂ impact in relatable terms (e.g., "equivalent to charging 195 smartphones")
- Adjusts shipping carbon dynamically based on delivery distance

### 2. AI-Powered Sustainability Recommendations
- Analyzes product attributes to suggest lower-carbon alternatives
- Shows exact percentage reduction in emissions
- Drives green upselling through intelligent product positioning

### 3. Carbon Offset Integration
- Enables customers to offset purchase carbon footprint at checkout
- ₹25/kg CO₂ offset pricing model (configurable)
- Logs all offset transactions with email and timestamp
- Stores data for customer persistence and eco-profile tracking

### 4. Operator Widget - Sustainability Dashboard
- Displays visitor eco-history in the operator chat console
- Shows total offsets, CO₂ impact, and rupee contributions
- Provides AI-generated talking points for support agents
- Empowers operators with context-aware eco-data during live chats

---

## Tech Stack

- **Backend**: Node.js + Express.js
- **Frontend**: Vanilla JavaScript + CSS (responsive widget)
- **Bot Platform**: Zoho SalesIQ (webhook-based)
- **Data Storage**: In-memory arrays (demo) / Airtable/Sheets (production)
- **APIs**: RESTful endpoints for carbon calculation, recommendations, offset logging

---

## Prerequisites

- **Node.js** v14+ and npm
- **ngrok** (for exposing localhost to public URLs)
- **Zoho SalesIQ** account with admin access
- A product catalog in `data/products.json`

---

## Setup Instructions

### Step 1: Install Dependencies

```bash
cd D:\projects\ecocart-advisor
npm install
```

### Step 2: Start the Backend Server

```bash
node server.js
```

You should see:

```
EcoCart Advisor server running on http://localhost:3000/
```

### Step 3: Expose with ngrok

In a new terminal:

```bash
ngrok http 3000
```

Copy the public ngrok URL (e.g., `https://puffy-luci-laccolithic.ngrok-free.dev`). You'll use this for SalesIQ configuration.

### Step 4: Configure Zoho SalesIQ Webhook

1. Go to **Settings → Bots → Zobot → EcoCart Advisor → Configuration → Webhook**
2. Update the webhook URL to:

   ```
   https://<your-ngrok-url>/zobot/webhook
   ```

3. Click **Publish**

### Step 5: Add SalesIQ Embed Script to Website

In your `public/index.html`, ensure the SalesIQ script is in the `<body>` tag:

```html
<script>
  window.$zoho = window.$zoho || {};
  $zoho.salesiq = $zoho.salesiq || { ready: function () {} };
</script>
<script
  id="zsiqscript"
  src="https://salesiq.zohopublic.com/widget?wc=siq..."
  defer
></script>
```

### Step 6: Deploy Operator Widget

The operator widget (`public/operator-widget.html`) is automatically served from your ngrok domain:

```
https://<your-ngrok-url>/operator-widget.html?email={visitor.email}
```

This widget is registered in **SalesIQ → Settings → Widgets** as **"EcoCart Visitor Profile"** and appears in the operator console during conversations.

---

## API Endpoints

### `POST /zobot/webhook`

**SalesIQ bot webhook handler**

Triggers on visitor greeting, message, and handoff. Handles product selection, carbon calculation, recommendations, and offset logging. Returns JSON replies with suggestions for the SalesIQ chat UI.

**Example Request:**

```json
{
  "handler": "trigger",
  "visitor": { "email": "user@example.com" }
}
```

**Example Response:**

```json
{
  "action": "reply",
  "replies": ["Want to know the environmental impact of this purchase?"],
  "suggestions": ["Yes, show impact", "Not now"]
}
```

---

### `POST /api/carbon/calculate`

**Calculates carbon footprint for a product**

**Request:**

```json
{
  "productId": "tshirt-regular",
  "distanceKm": 500
}
```

**Response:**

```json
{
  "productId": "tshirt-regular",
  "productName": "Regular T-Shirt",
  "kgCO2": 3.1,
  "equivalent": "Charging ~378 smartphones"
}
```

---

### `POST /api/recommend`

**Gets greener product alternatives**

**Request:**

```json
{
  "productId": "tshirt-regular"
}
```

**Response:**

```json
{
  "current": { "id": "tshirt-regular", "name": "Regular T-Shirt" },
  "alternative": { "id": "tshirt-organic", "name": "Organic Cotton T-Shirt" },
  "reductionPercentage": 50
}
```

---

### `POST /api/offset`

**Logs a carbon offset transaction**

**Request:**

```json
{
  "email": "user@example.com",
  "productId": "tshirt-regular",
  "productName": "Regular T-Shirt",
  "kgCO2": 3.1
}
```

**Response:**

```json
{
  "success": true,
  "offsetAmount": 77.5,
  "currency": "INR",
  "message": "Offset recorded for 3.1 kg CO₂. Estimated contribution: ₹77.5."
}
```

---

### `GET /api/score?email=...`

**Gets eco-summary for a visitor**

**Request:**

```
GET /api/score?email=11jaswanth@gmail.com
```

**Response:**

```json
{
  "email": "11jaswanth@gmail.com",
  "totalOffsets": 3,
  "totalKgCO2": 8.2,
  "totalContributionINR": 205,
  "recent": [
    {
      "productName": "Regular T-Shirt",
      "kgCO2": 3.1,
      "offsetAmount": 77.5,
      "createdAt": "2025-11-29T03:20:00Z"
    }
  ]
}
```

---

### `GET /api/widget/visitor?email=...`

**Gets operator widget data for a visitor**

**Request:**

```
GET /api/widget/visitor?email=11jaswanth@gmail.com
```

**Response:**

```json
{
  "email": "11jaswanth@gmail.com",
  "totalOffsets": 3,
  "totalKgCO2": 8.2,
  "totalContributionINR": 205,
  "recent": [
    {
      "productName": "Regular T-Shirt",
      "kgCO2": 3.1,
      "offsetAmount": 77.5,
      "createdAt": "2025-11-29T03:20:00Z"
    }
  ],
  "summary": "This visitor has offset 8.2 kg CO₂ (₹205) so far, mainly from Regular T-Shirt orders."
}
```

---

## User Flow

### Visitor Journey

1. **Visit Website** → SalesIQ bot greets with a sustainability question
2. **Click "Yes, show impact"** → Bot asks which product
3. **Select Product** → Bot displays:
   - Carbon footprint (kg CO₂)
   - Relatable equivalent (smartphone charges, etc.)
   - Greener alternative with % reduction
4. **Ask "Offset this purchase"** → Bot asks for email
5. **Provide Email** → Bot:
   - Logs offset transaction (₹25/kg CO₂)
   - Shows confirmation and gratitude
   - Persists data for future visits

### Operator Journey

1. **Open Visitor Chat** in the SalesIQ console
2. **"EcoCart Visitor Profile" widget appears** showing:
   - Total CO₂ offset by visitor
   - Total rupee contribution
   - Recent offset transactions
   - AI summary for talking points
3. **Agent uses eco-context** to personalize conversation and upsell sustainable products

---

## Project Structure

```
ecocart-advisor/
├── server.js               # Express backend + bot webhook + APIs
├── public/
│   ├── index.html          # Demo store website
│   ├── app.js              # Product listing logic
│   ├── style.css           # Website styling
│   └── operator-widget.html# SalesIQ operator widget UI
├── data/
│   └── products.json       # Product catalog with carbon data
├── README.md               # This file
└── package.json            # Dependencies
```

---

## Testing the Application

### Test 1: Bot on Website

- Open: `https://<ngrok-url>/`
- See SalesIQ chat bubble
- Click → greeting appears
- "Yes, show impact" → product list
- Select product → carbon impact displays
- Type "Offset this" → email prompt
- Enter email → confirmation with offset amount

### Test 2: Operator Widget

- Open SalesIQ operator console
- Start a chat with the visitor
- Look for **"EcoCart Visitor Profile"** widget
- Verify eco-data displays correctly
- Check summary and recent offsets

### Test 3: API Endpoints

**Carbon calculation**

```bash
curl -X POST http://localhost:3000/api/carbon/calculate \
  -H "Content-Type: application/json" \
  -d '{"productId":"tshirt-regular","distanceKm":500}'
```

**Offset logging**

```bash
curl -X POST http://localhost:3000/api/offset \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","productId":"tshirt-regular","productName":"Regular T-Shirt","kgCO2":3.1}'
```

**Widget data**

```bash
curl "http://localhost:3000/api/widget/visitor?email=test@example.com"
```

---

## Key Differentiators

1. **Proactive Engagement** – Bot initiates sustainability conversation at the critical purchase moment (not reactive)
2. **Real-Time Carbon Data** – Integration-ready with carbon calculation APIs (Climatiq, Carbon Interface)
3. **Greener Recommendations** – AI-powered alternatives, not generic suggestions
4. **Operator Enablement** – Widget gives support agents eco-context for personalized upselling
5. **Enterprise Security** – OTP verification and RSA webhook signing planned for production
6. **Gamification Ready** – Persistent eco-profile enables future loyalty programs and achievements

---

## Future Enhancements

- **Airtable/Google Sheets Integration** – Replace in-memory storage with a persistent DB
- **Stripe Climate API** – Real offset transactions with carbon project partners
- **Zia AI Integration** – ML-powered product recommendations based on eco-preferences
- **Gamification Engine** – Achievement badges, sustainability scores, monthly impact reports
- **CRM Enrichment** – Auto-tag leads in HubSpot/Pipedrive with eco-preferences
- **Email Automation** – SendGrid integration for offset certificates and impact reports

---

## Configuration

### Product Catalog (`data/products.json`)

```json
[
  {
    "id": "tshirt-regular",
    "name": "Regular T-Shirt",
    "category": "clothing",
    "weightKg": 0.2,
    "baseEmissionFactor": 5.5
  }
]
```

### Offset Pricing

Edit in `server.js` → `app.post('/api/offset', ...)`:

```javascript
const ratePerKg = 25; // ₹25 per kg CO₂ (adjustable)
```

---

## Security Notes

- Webhook URL must be HTTPS (ngrok provides this automatically)
- SalesIQ validates HTTP 200 response on webhook activation
- Sensitive data (offset emails) currently logged in memory only (use Airtable or DB in production)
- RSA public key is available in SalesIQ widget settings for signature verification

---

## License

This project is submitted for the **Zoho Cliqtrix Hackathon 2025**. All code and documentation are proprietary.

---

## Author

Built for sustainable e-commerce innovation.

---

## Support

For issues or questions about the implementation:

1. Check API endpoint responses in the browser console
2. Review ngrok logs for webhook delivery
3. Verify SalesIQ webhook URL configuration
4. Check the `node server.js` terminal for backend errors