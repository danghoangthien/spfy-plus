# Edge Cases Documentation

This document addresses 5 selected edge cases for the Shopify Plus pricing and VAT logic implementation (as per assignment requirements: "pick at least 5 and address them").

## Selected Edge Cases (5)

1. ✅ VAT-inclusive vs VAT-exclusive display and what "original price" means
2. ✅ Multi-currency and rounding
3. ✅ Discount stacking rules / precedence with other promos
4. ✅ Customer eligibility changes mid-session or after order
5. ✅ Missing/invalid metafields / data quality

---

## 1. VAT-Inclusive vs VAT-Exclusive Display

### Problem

In VAT-inclusive pricing regions (e.g., UK, EU), prices shown include VAT. When displaying "original price" vs "member price", we need to clarify:
- Is the original price VAT-inclusive or exclusive?
- What does "original price" mean in a VAT-inclusive context?

### Solution

**Assumption**: Shopify stores prices as VAT-exclusive in the database, but displays them as VAT-inclusive based on customer location and tax settings.

**Approach**:
1. **Original Price Definition**: The "original price" is the base product price (VAT-exclusive) before any member discount. This is consistent regardless of VAT status.
2. **Display Logic**:
   - Show prices as VAT-inclusive in regions where required
   - Add clear labels: "including VAT" or "excluding VAT"
   - For VAT-exempt customers, show "VAT-exempt" messaging
3. **Member Price Calculation**:
   - Member price is applied to base price (VAT-exclusive)
   - VAT is then calculated on the member price
   - For VAT-exempt customers, no VAT is added

**Implementation**:

```liquid
{% comment %} In price-display.liquid {% endcomment %}
<div class="price-display">
  <div class="price-original">
    <span class="price-label">Was:</span>
    <span class="price-value">{{ original_price | money }}</span>
    {% unless customer.metafields.custom.isTaxExempt %}
      <span class="vat-label">(incl. VAT)</span>
    {% endunless %}
  </div>
  <div class="price-effective">
    <span class="price-label">Member price:</span>
    <span class="price-value">{{ effective_price | money }}</span>
    {% if customer.metafields.custom.isTaxExempt %}
      <span class="vat-label">(VAT-exempt)</span>
    {% else %}
      <span class="vat-label">(incl. VAT)</span>
    {% endif %}
  </div>
</div>
```

**Testing**:
- Test with VAT-inclusive regions (UK, EU)
- Test with VAT-exclusive regions (US)
- Test with VAT-exempt customers
- Verify price calculations match Shopify's tax system

---

## 2. Multi-Currency and Rounding

### Problem

Different currencies have different decimal precision (e.g., JPY has no decimals, USD has 2). Rounding can cause discrepancies between calculated prices and displayed prices.

### Solution

**Approach**:
1. **Work in Smallest Currency Unit**: Always calculate in cents (or equivalent smallest unit)
2. **Let Shopify Handle Formatting**: Use Shopify's money filters for display
3. **Round at Final Step**: Only round when converting to display format
4. **Test Edge Cases**: 0.01 differences, currency-specific rounding rules

**Implementation**:

```javascript
// In pricing-engine.js
calculatePrice(basePrice, compareAtPrice, memberPrice, isClubMember) {
  // All prices in cents (smallest currency unit)
  const effectivePrice = isClubMember && memberPrice ? memberPrice : basePrice;
  
  // Return in cents - let Shopify format for display
  return {
    effectivePrice, // in cents
    originalPrice,  // in cents
    // ...
  };
}

// In Liquid template
<span class="price-value">{{ effective_price | money }}</span>
```

**Currency-Specific Considerations**:
- **JPY**: No decimals, round to nearest yen
- **USD/EUR**: 2 decimals, round to nearest cent
- **KWD**: 3 decimals, round to nearest fils

**Testing**:
- Test with JPY (no decimals)
- Test with currencies with 3+ decimals
- Test rounding edge cases (0.005, 0.015)
- Verify prices match exactly between cart and checkout

---

## 3. Discount Stacking Rules / Precedence

### Problem

Member pricing can combine with discount codes and automatic promotions. Need to define precedence and stacking rules.

### Solution

**Precedence Rules**:
1. **Base Price**: Product's standard price
2. **Member Price**: Applied first (becomes new base price)
3. **Discount Codes**: Applied to member price (if applicable)
4. **Automatic Promotions**: Applied last

**Business Rule**: Member pricing is a "base price adjustment", not a discount. Other discounts apply on top of member price.

**Implementation**:

```typescript
// In Shopify Function
function transformLineItem(line: CartLine, eligibility: Eligibility): CartLineTransform {
  // Step 1: Apply member pricing (if eligible)
  let effectivePrice = line.merchandise.price.amount;
  
  if (eligibility.isClubMember && memberPrice) {
    effectivePrice = memberPrice; // Member price becomes new base
  }
  
  // Step 2: Shopify applies discount codes automatically
  // (We don't modify discount codes in Functions)
  
  // Step 3: Shopify applies automatic promotions
  // (We don't modify automatic promotions in Functions)
  
  return {
    update: {
      id: line.id,
      cost: {
        amountPerQuantity: { amount: effectivePrice.toString() }
      }
    }
  };
}
```

**Testing Scenarios**:
1. Member price + 10% discount code → Member price first, then 10% off
2. Member price + "Buy 2 Get 1 Free" → Member price on all items, then promotion
3. Member price + automatic "Free shipping over $100" → Both apply independently

**Documentation**: Document expected behavior in admin guide and customer support docs.

---

## 4. Customer Eligibility Changes Mid-Session or After Order

### Problem

What happens if:
- Customer adds items as guest, then becomes member before checkout?
- Customer is member when ordering, but membership expires after order?
- Customer eligibility changes while cart is open?

### Solution

**Scenario 1: Guest → Member Before Checkout**
- ✅ **Handled**: Cart recalculation on login (see cart-manager.js)
- Functions re-runs with updated customer context
- Prices update automatically

**Scenario 2: Member → Non-Member After Order**
- ✅ **Handled**: Order prices are locked at order creation
- Eligibility snapshot stored in order attributes
- Refunds use order prices (member price if that's what was charged)
- No retroactive price changes

**Scenario 3: Eligibility Changes Mid-Session**
- ✅ **Handled**: Cart recalculation on any cart update
- Functions re-runs with current customer context
- Prices update to reflect current eligibility

**Implementation**:

```javascript
// In cart-manager.js
async handleCustomerLogin() {
  // Clear cache to force re-fetch
  this.pricingEngine.clearCache();
  
  // Trigger cart recalculation
  await this.recalculateCart();
  
  // Functions will re-run with updated customer context
  // Prices will update automatically
}
```

**Testing**:
- Add items as guest → login as member → verify prices update
- Create order as member → revoke membership → verify order unchanged
- Change eligibility while cart open → verify prices update

---

## 5. Missing/Invalid Metafields / Data Quality

### Problem

What happens if:
- `memberPrice` metafield is missing?
- `memberPrice` is invalid (e.g., negative, higher than base price)?
- `isClubMember` metafield is missing or invalid?

### Solution

**Validation Rules**:

1. **Missing `memberPrice`**:
   - Fall back to base price
   - Log warning for admin review
   - Show "Member pricing not available" message (optional)

2. **Invalid `memberPrice`** (higher than base price):
   - Use base price instead
   - Log error for admin review
   - Alert admin to fix data

3. **Missing `isClubMember`**:
   - Default to `false` (non-member)
   - Log warning for data quality

**Implementation**:

```typescript
// In Functions
function calculateEffectivePrice(
  basePrice: number,
  memberPrice: number | null,
  isClubMember: boolean
): PriceResolution {
  if (isClubMember && memberPrice !== null) {
    // Validate memberPrice
    if (memberPrice <= 0) {
      console.error('Invalid memberPrice: must be positive', { memberPrice });
      return {
        effectivePrice: basePrice,
        appliedRules: ['MEMBER_PRICE_INVALID'],
        validation: { hasMemberPrice: true, memberPriceValid: false }
      };
    }
    
    if (memberPrice > basePrice) {
      console.warn('Member price higher than base price, using base price', {
        basePrice,
        memberPrice
      });
      return {
        effectivePrice: basePrice,
        appliedRules: ['MEMBER_PRICE_INVALID'],
        validation: { hasMemberPrice: true, memberPriceValid: false }
      };
    }
    
    return {
      effectivePrice: memberPrice,
      appliedRules: ['MEMBER_PRICE'],
      validation: { hasMemberPrice: true, memberPriceValid: true }
    };
  }
  
  if (isClubMember && memberPrice === null) {
    console.warn('Member customer but no memberPrice metafield', { productId });
    return {
      effectivePrice: basePrice,
      appliedRules: ['MEMBER_PRICE_MISSING'],
      validation: { hasMemberPrice: false, memberPriceValid: false }
    };
  }
  
  return {
    effectivePrice: basePrice,
    appliedRules: ['STANDARD_PRICE'],
    validation: { hasMemberPrice: false, memberPriceValid: true }
  };
}
```

**Admin Dashboard** (Future):
- List products with missing `memberPrice`
- List products with invalid `memberPrice`
- Bulk validation and fixing tools

**Testing**:
- Test with missing `memberPrice`
- Test with invalid `memberPrice` (negative, > base price)
- Test with missing `isClubMember`
- Verify fallback behavior

---

## Summary

The 5 selected edge cases have been addressed with:
- ✅ Clear problem definition
- ✅ Solution approach
- ✅ Implementation details (pseudocode/examples)
- ✅ Testing strategy
- ✅ Fallback behavior

The implementation is designed to handle these edge cases gracefully, with proper error handling, logging, and fallback behavior to ensure a good customer experience even when edge cases occur.

## Note on Other Edge Cases

The following edge cases were considered but not selected for this implementation:
- Draft orders with price locking / quotes
- POS differences vs online checkout
- Refunds/returns and audit trail
- Performance with large carts

These may be addressed in future iterations based on business requirements.

