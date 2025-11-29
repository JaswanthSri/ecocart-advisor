const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Simple in-memory store for offsets (demo only)
const offsets = [];
let lastProductForOffset = null;

// Load products
const products = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'products.json'), 'utf8')
);

// Serve static site
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Products API
app.get('/api/products', (req, res) => {
  res.json(products);
});

// Utility: get product by id
function getProductById(id) {
  return products.find(p => p.id === id);
}

// POST /api/carbon/calculate
app.post('/api/carbon/calculate', (req, res) => {
  const { productId, distanceKm = 500 } = req.body;

  const product = getProductById(productId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const weight = product.weightKg || 0;
  const base = product.baseEmissionFactor || 0;

  // Simple model: manufacturing + shipping
  const manufacturing = base * weight;
  const shippingFactor =
    product.category === 'shipping' ? product.baseEmissionFactor : 0.0002;
  const shipping = distanceKm * shippingFactor;

  const kgCO2 = Number((manufacturing + shipping).toFixed(2));

  // Simple equivalence: 0.0082 kg per smartphone full charge approx
  const smartphones = Math.round(kgCO2 / 0.0082);

  res.json({
    productId,
    productName: product.name,
    kgCO2,
    equivalent: `Charging ~${smartphones} smartphones`
  });
});

// POST /api/recommend
app.post('/api/recommend', (req, res) => {
  const { productId } = req.body;
  const current = getProductById(productId);
  if (!current) {
    return res.status(404).json({ error: 'Product not found' });
  }

  // Find same category products with lower baseEmissionFactor
  const candidates = products.filter(
    p => p.category === current.category && p.id !== current.id
  );

  if (!candidates.length) {
    return res.json({ message: 'No greener alternatives found.' });
  }

  // Choose product with minimum baseEmissionFactor
  const best = candidates.reduce((min, p) =>
    p.baseEmissionFactor < min.baseEmissionFactor ? p : min
  );

  const reduction =
    ((current.baseEmissionFactor - best.baseEmissionFactor) /
      current.baseEmissionFactor) *
    100;

  res.json({
    current: {
      id: current.id,
      name: current.name,
      baseEmissionFactor: current.baseEmissionFactor
    },
    alternative: {
      id: best.id,
      name: best.name,
      baseEmissionFactor: best.baseEmissionFactor
    },
    reductionPercentage: Math.round(reduction)
  });
});

// POST /api/offset
app.post('/api/offset', (req, res) => {
  const { email, productId, productName, kgCO2 } = req.body;

  if (!email || !productId || typeof kgCO2 !== 'number') {
    return res
      .status(400)
      .json({ error: 'email, productId, and kgCO2 are required' });
  }

  // Simple pricing model: ₹25 per kg CO2
  const ratePerKg = 25;
  const offsetAmount = Number((kgCO2 * ratePerKg).toFixed(2));

  const record = {
    email,
    productId,
    productName: productName || '',
    kgCO2,
    offsetAmount,
    createdAt: new Date().toISOString()
  };

  offsets.push(record);

  return res.json({
    success: true,
    offsetAmount,
    currency: 'INR',
    message: `Offset recorded for ${kgCO2} kg CO₂. Estimated contribution: ₹${offsetAmount}.`
  });
});

// GET /api/score?email=...
app.get('/api/score', (req, res) => {
  const email = (req.query.email || '').toString().toLowerCase().trim();

  if (!email) {
    return res.status(400).json({ error: 'email query param is required' });
  }

  const userOffsets = offsets.filter(
    o => (o.email || '').toLowerCase().trim() === email
  );

  if (!userOffsets.length) {
    return res.json({
      email,
      totalOffsets: 0,
      totalKgCO2: 0,
      totalContributionINR: 0,
      recent: []
    });
  }

  const totalKgCO2 = userOffsets.reduce((sum, o) => sum + o.kgCO2, 0);
  const totalContributionINR = userOffsets.reduce(
    (sum, o) => sum + o.offsetAmount,
    0
  );

  const recent = userOffsets
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)
    .map(o => ({
      productName: o.productName,
      kgCO2: o.kgCO2,
      offsetAmount: o.offsetAmount,
      createdAt: o.createdAt
    }));

  res.json({
    email,
    totalOffsets: userOffsets.length,
    totalKgCO2: Number(totalKgCO2.toFixed(2)),
    totalContributionINR: Number(totalContributionINR.toFixed(2)),
    recent
  });
});

// GET /api/widget/visitor?email=...
app.get('/api/widget/visitor', (req, res) => {
  const email = (req.query.email || '').toString().toLowerCase().trim();

  if (!email) {
    return res.status(400).json({ error: 'email query param is required' });
  }

  const userOffsets = offsets.filter(
    o => (o.email || '').toLowerCase().trim() === email
  );

  let totalOffsets = 0;
  let totalKgCO2 = 0;
  let totalContributionINR = 0;
  let recent = [];
  let summary = 'No eco activity recorded yet for this visitor.';

  if (userOffsets.length) {
    totalOffsets = userOffsets.length;
    totalKgCO2 = userOffsets.reduce((sum, o) => sum + o.kgCO2, 0);
    totalContributionINR = userOffsets.reduce(
      (sum, o) => sum + o.offsetAmount,
      0
    );

    recent = userOffsets
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 3)
      .map(o => ({
        productName: o.productName,
        kgCO2: o.kgCO2,
        offsetAmount: o.offsetAmount,
        createdAt: o.createdAt
      }));

    const mainProduct = recent[0]?.productName || 'their orders';
    summary = `This visitor has offset ${totalKgCO2.toFixed(
      2
    )} kg CO₂ (₹${totalContributionINR.toFixed(
      2
    )}) so far, mainly from ${mainProduct}.`;
  }

  res.json({
    email,
    totalOffsets,
    totalKgCO2: Number(totalKgCO2.toFixed(2)),
    totalContributionINR: Number(totalContributionINR.toFixed(2)),
    recent,
    summary
  });
});


let recommendMode = false;

// Very simple email check for demo
function looksLikeEmail(str) {
  return str.includes('@') && str.includes('.');
}

// Zobot webhook endpoint
app.post('/zobot/webhook', async (req, res) => {
  console.log('Zobot webhook hit:', JSON.stringify(req.body, null, 2));

  const payload = req.body || {};
  const handler = payload.handler || ''; // "trigger" or "message"
  const msgObj =
    (payload.message || (payload.request && payload.request.message) || {}) ||
    {};
  const raw = msgObj.text || '';
  const text = raw.toString().toLowerCase().trim();

  console.log('handler =', handler);
  console.log('raw text =', JSON.stringify(raw));
  console.log('normalized text =', JSON.stringify(text));

  // 1) Trigger greeting
  if (handler === 'trigger') {
    return res.json({
      action: 'reply',
      replies: [
        'Want to know the environmental impact of this purchase? I can calculate the carbon footprint and suggest greener alternatives.'
      ],
      suggestions: ['Yes, show impact', 'Not now']
    });
  }

  // 2) User says "Yes, show impact" / "show carbon impact" → ask for product
  if (
    handler === 'message' &&
    (text === 'yes, show impact' ||
      text === 'show carbon impact' ||
      text === 'show impact')
  ) {
    recommendMode = false;
    const suggestions = products.map(p => p.name);

    return res.json({
      action: 'reply',
      replies: ['Great! Which product are you looking at right now?'],
      suggestions
    });
  }

  // 3) User picked a product (e.g. "Regular T-Shirt", "Express Shipping")
  if (handler === 'message' && text.length > 0) {
    const selectedProduct = products.find(
      p => p.name.toLowerCase() === text
    );

    if (selectedProduct) {
      lastProductForOffset = selectedProduct; // remember for offset
      return handleCarbonForProduct(selectedProduct.id, res);
    }
  }

  // 4) User wants to offset (free-text)
  if (
    handler === 'message' &&
    (text.includes('offset') || text.includes('compensate'))
  ) {
    if (!lastProductForOffset) {
      return res.json({
        action: 'reply',
        replies: [
          'Tell me which product first, then I can calculate and offset its footprint.'
        ]
      });
    }

    return res.json({
      action: 'reply',
      replies: [
        'Sure, I can help you offset this purchase.',
        'Please share your email address so I can log this offset.'
      ]
    });
  }

  // 5) Email for offset
  if (handler === 'message' && looksLikeEmail(text)) {
    if (!lastProductForOffset) {
      return res.json({
        action: 'reply',
        replies: [
          'Thanks for the email. Next time, pick a product and ask me to offset that purchase.'
        ]
      });
    }

    try {
      const product = lastProductForOffset;

      const response = await axios.post(
        'http://localhost:3000/api/carbon/calculate',
        {
          productId: product.id,
          distanceKm: 500
        }
      );
      const data = response.data;

      const offsetRes = await axios.post(
        'http://localhost:3000/api/offset',
        {
          email: raw,
          productId: product.id,
          productName: product.name,
          kgCO2: data.kgCO2
        }
      );

      const o = offsetRes.data;

      return res.json({
        action: 'reply',
        replies: [
          o.message ||
            `Your offset for ${data.kgCO2} kg CO₂ has been recorded.`,
          'Thank you for supporting a lower‑carbon future.'
        ]
      });
    } catch (err) {
      console.error('Error while offsetting:', err.message);
      return res.json({
        action: 'reply',
        replies: [
          'Something went wrong while recording the offset. Please try again in a moment.'
        ]
      });
    }
  }

  // 6) Skip / not now
  if (
    handler === 'message' &&
    (text === 'skip' || text === 'skipped' || text === 'not now')
  ) {
    recommendMode = false;
    return res.json({
      action: 'reply',
      replies: [
        'No problem. If you change your mind, say "Show carbon impact" and I will help you analyze this purchase.'
      ]
    });
  }

  // 7) Fallback
  recommendMode = false;
  return res.json({
    action: 'reply',
    replies: [
      'I am EcoCart Advisor. I can calculate carbon footprint for products and suggest greener alternatives. Say "Show carbon impact" to start.'
    ]
  });
});

// Helper: carbon + inline recommendation
async function handleCarbonForProduct(productId, res) {
  try {
    const response = await axios.post(
      'http://localhost:3000/api/carbon/calculate',
      {
        productId,
        distanceKm: 500
      }
    );

    const data = response.data;

    // Immediately also get recommendation
    const recResponse = await axios.post(
      'http://localhost:3000/api/recommend',
      { productId }
    );
    const rec = recResponse.data;

    const recLine = rec.message
      ? rec.message
      : `If you switch to ${rec.alternative.name}, you can cut base emissions by around ${rec.reductionPercentage}%.`;

    return res.json({
      action: 'reply',
      replies: [
        `${data.productName} emits about ${data.kgCO2} kg CO₂ for this order, which is like ${data.equivalent}.`,
        recLine,
        'If you like, you can say "Offset this purchase" or ask about another product.'
      ]
    });
  } catch (err) {
    console.error('Error in handleCarbonForProduct:', err.message);
    return res.json({
      action: 'reply',
      replies: [
        'Sorry, something went wrong while calculating the carbon footprint or recommendation.'
      ]
    });
  }
}


// (Optional) standalone recommendation helper (not used now, but kept)
async function handleRecommendation(productId, res) {
  try {
    const response = await axios.post(
      'http://localhost:3000/api/recommend',
      { productId }
    );
    const data = response.data;

    if (data.message) {
      return res.json({
        action: 'reply',
        replies: [data.message]
      });
    }

    return res.json({
      action: 'reply',
      replies: [
        `If you switch to ${data.alternative.name}, you can cut base emissions by around ${data.reductionPercentage}%.`
      ],
      suggestions: [
        `Switch to ${data.alternative.name}`,
        'Keep current product'
      ]
    });
  } catch (err) {
    console.error('Error in handleRecommendation:', err.message);
    return res.json({
      action: 'reply',
      replies: [
        'Could not fetch recommendations right now. Please try again in a moment.'
      ]
    });
  }
}

// Start server
app.listen(PORT, () => {
  console.log(`EcoCart Advisor server running on http://localhost:${PORT}`);
});
