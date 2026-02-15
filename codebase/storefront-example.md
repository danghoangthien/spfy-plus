# Storefront Rendering Example (Cross-Track Requirement)

This document provides a small storefront rendering example showing how "was X, now Y" pricing is displayed and where those numbers come from.

## Overview

The pricing decision engine outputs `displayFields` that contain all the information needed to render prices in the storefront. This example shows how to use those fields in a Shopify theme.

## Price Resolution Output

The pricing engine provides the following display fields:

```typescript
{
  originalPrice: 12000,      // in cents ($120.00)
  effectivePrice: 8000,     // in cents ($80.00)
  showOriginal: true,        // whether to show "was X"
  appliedRule: "MEMBER_PRICE",
  savings: 4000              // in cents ($40.00)
}
```

## Liquid Template Example

```liquid
{% comment %}
  Product Price Display Component
  Shows "was X, now Y" pricing based on pricing engine output
{% endcomment %}

<div class="product-pricing" data-product-id="{{ product.id }}">
  
  {% comment %}
    In a real implementation, these values would come from the pricing engine
    For this example, we'll show the structure
  {% endcomment %}
  
  {% liquid
    # These values would be fetched from pricing engine API
    assign original_price = 12000 | divided_by: 100.0
    assign effective_price = 8000 | divided_by: 100.0
    assign show_original = true
    assign applied_rule = "MEMBER_PRICE"
    assign savings = 4000 | divided_by: 100.0
  %}

  {% comment %} Original price (was X) {% endcomment %}
  {% if show_original %}
    <div class="price-original">
      <span class="price-label">Was:</span>
      <span class="price-value price-strikethrough">{{ original_price | money }}</span>
    </div>
  {% endif %}

  {% comment %} Effective price (now Y) {% endcomment %}
  <div class="price-effective">
    {% if applied_rule == "MEMBER_PRICE" %}
      <span class="price-label">Member price:</span>
    {% else %}
      <span class="price-label">Price:</span>
    {% endif %}
    <span class="price-value price-current">{{ effective_price | money }}</span>
    
    {% if applied_rule == "MEMBER_PRICE" %}
      <span class="member-badge">Member</span>
    {% endif %}
  </div>

  {% comment %} Savings display {% endcomment %}
  {% if savings > 0 %}
    <div class="price-savings">
      <span class="savings-label">You save:</span>
      <span class="savings-value">{{ savings | money }}</span>
    </div>
  {% endif %}
</div>
```

## JavaScript Integration Example

```javascript
/**
 * Update price display using pricing engine output
 * This would be called after fetching prices from the pricing engine API
 */
function updatePriceDisplay(productId, displayFields) {
  const pricingElement = document.querySelector(`[data-product-id="${productId}"]`);
  if (!pricingElement) return;

  const { originalPrice, effectivePrice, showOriginal, appliedRule, savings } = displayFields;

  // Convert cents to dollars for display
  const originalPriceDollars = originalPrice / 100;
  const effectivePriceDollars = effectivePrice / 100;
  const savingsDollars = savings / 100;

  // Update original price (was X)
  if (showOriginal) {
    const originalEl = pricingElement.querySelector('.price-original');
    if (originalEl) {
      originalEl.innerHTML = `
        <span class="price-label">Was:</span>
        <span class="price-value price-strikethrough">${formatMoney(originalPriceDollars)}</span>
      `;
      originalEl.style.display = 'block';
    }
  }

  // Update effective price (now Y)
  const effectiveEl = pricingElement.querySelector('.price-effective');
  if (effectiveEl) {
    const label = appliedRule === 'MEMBER_PRICE' ? 'Member price:' : 'Price:';
    const badge = appliedRule === 'MEMBER_PRICE' ? '<span class="member-badge">Member</span>' : '';
    
    effectiveEl.innerHTML = `
      <span class="price-label">${label}</span>
      <span class="price-value price-current">${formatMoney(effectivePriceDollars)}</span>
      ${badge}
    `;
  }

  // Update savings
  if (savingsDollars > 0) {
    const savingsEl = pricingElement.querySelector('.price-savings');
    if (savingsEl) {
      savingsEl.innerHTML = `
        <span class="savings-label">You save:</span>
        <span class="savings-value">${formatMoney(savingsDollars)}</span>
      `;
      savingsEl.style.display = 'block';
    }
  }
}

/**
 * Format money for display
 */
function formatMoney(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
}

/**
 * Example: Fetch prices from pricing engine and update display
 */
async function fetchAndDisplayPrices(productId, customerId, isClubMember) {
  // Call pricing engine API (would be your backend endpoint)
  const response = await fetch('/api/pricing/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customer: {
        id: customerId,
        isClubMember: isClubMember,
        isTaxExempt: false
      },
      lineItems: [{
        productId: productId,
        variantId: 'variant-1',
        basePrice: 10000, // $100 in cents
        compareAtPrice: 12000, // $120 in cents
        memberPrice: 8000, // $80 in cents
        quantity: 1
      }]
    })
  });

  const result = await response.json();
  const displayFields = result.displayFields[0]; // First (and only) line item

  // Update UI
  updatePriceDisplay(productId, displayFields);
}

// Example usage
document.addEventListener('DOMContentLoaded', () => {
  const productId = 'product-123';
  const customerId = window.customerId || 'guest';
  const isClubMember = window.customerIsClubMember || false;

  fetchAndDisplayPrices(productId, customerId, isClubMember);
});
```

## CSS Styling Example

```css
.price-display {
  margin: 1rem 0;
}

.price-original {
  margin-bottom: 0.5rem;
}

.price-label {
  display: inline-block;
  font-size: 0.875rem;
  color: #666;
  margin-right: 0.5rem;
}

.price-value {
  font-size: 1.25rem;
  font-weight: 600;
  color: #333;
}

.price-strikethrough {
  text-decoration: line-through;
  color: #999;
  font-size: 1rem;
}

.price-current {
  color: #667eea;
  font-size: 1.5rem;
}

.member-badge {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  background: #667eea;
  color: white;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-left: 0.5rem;
}

.price-savings {
  margin-top: 0.5rem;
  padding: 0.5rem;
  background: #f0f9ff;
  border-radius: 8px;
}

.savings-label {
  font-size: 0.875rem;
  color: #666;
  margin-right: 0.5rem;
}

.savings-value {
  font-size: 1rem;
  font-weight: 600;
  color: #10b981;
}
```

## Data Flow

```
┌─────────────────────────────────────┐
│   Pricing Decision Engine           │
│   (Backend/TypeScript)               │
│                                      │
│   Input: Customer + Line Items      │
│   Output: displayFields             │
└──────────────┬──────────────────────┘
               │
               │ JSON API Response
               ▼
┌─────────────────────────────────────┐
│   Storefront (Liquid/JavaScript)     │
│                                      │
│   1. Fetch prices from API          │
│   2. Extract displayFields          │
│   3. Render "was X, now Y"          │
└─────────────────────────────────────┘
```

## Key Points

1. **Price Values**: All prices come from the pricing engine's `displayFields` output
2. **Original Price**: Comes from `displayFields.originalPrice` (compare-at or base price)
3. **Effective Price**: Comes from `displayFields.effectivePrice` (member price or base)
4. **Show Original**: Controlled by `displayFields.showOriginal` boolean
5. **Applied Rule**: Used to determine labels and badges (e.g., "Member price" vs "Price")
6. **Savings**: Calculated as `originalPrice - effectivePrice`

## Example Output

For a member customer with a product that has:
- Base price: $100
- Compare-at price: $120
- Member price: $80

The display would show:
```
Was: $120.00
Member price: $80.00 [Member]
You save: $40.00
```

All these values come directly from the pricing engine's `displayFields` output.

