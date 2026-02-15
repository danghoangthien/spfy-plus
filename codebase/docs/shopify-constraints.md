# Shopify Constraints I Verified (and Assumptions I Made)

## Overview

This document lists Shopify-specific constraints discovered during the design process that influenced the architecture. It demonstrates the platform learning process and documents assumptions made where documentation was unclear.

## Verified Constraints

### 1. **Shopify Functions is the Only Way to Modify Prices at Checkout**

**Constraint**: Custom pricing logic must be implemented via Shopify Functions (Cart Transform or Discount Functions). Direct price manipulation via Storefront API or Liquid is not possible at checkout.

**Source**: [Shopify Functions - Cart Transform](https://shopify.dev/docs/api/functions/latest/cart-transform)

**Impact**: 
- All price enforcement must happen in Functions
- Frontend can only display prices, not enforce them
- Functions runs on every cart update and checkout load

**Assumption**: Functions execution is fast enough (<500ms) for good UX. If not, we'll need to optimize or consider caching strategies.

---

### 2. **Checkout is Platform-Controlled, Limited Customization**

**Constraint**: Checkout customization is limited to Checkout UI Extensions. You cannot inject arbitrary JavaScript or modify checkout HTML directly.

**Source**: [Checkout UI Extensions](https://shopify.dev/docs/api/checkout-ui-extensions/latest)

**Impact**:
- "Original vs member price" display in checkout requires UI Extensions
- Cannot use standard theme JavaScript in checkout
- Must use React-based extension components

**Assumption**: We'll use Checkout UI Extensions to show price breakdown, but if budget is limited, we can rely on cart page display only.

---

### 3. **Metafields Require Storefront API for Access in Theme**

**Constraint**: Product and customer metafields are not available in standard Liquid objects. Must use Storefront API (GraphQL) to fetch them.

**Source**: [Storefront API - Metafields](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage)

**Impact**:
- Theme JavaScript must make GraphQL queries to fetch metafields
- Adds latency to product page load
- Requires Storefront API access token

**Assumption**: Storefront API rate limits (default 40 points/second) are sufficient for our use case. If not, we'll implement caching.

---

### 4. **Shopify Scripts are Deprecated**

**Constraint**: Shopify Scripts (legacy discount/pricing system) are being phased out. New implementations should use Shopify Functions.

**Source**: [Shopify Scripts Deprecation](https://changelog.shopify.com/posts/shopify-scripts-deprecation)

**Impact**:
- Must use Functions, not Scripts
- Functions have different API and capabilities
- Migration path from Scripts to Functions exists

**Assumption**: Functions will be the long-term solution, so we build on Functions from the start.

---

### 5. **Tax Exemption is Native, Not Custom Logic**

**Constraint**: VAT/tax exemption is handled by Shopify's native tax system via `customer.taxExemptions` field. We don't need to calculate tax in Functions.

**Source**: [Customer Tax Exemption](https://shopify.dev/docs/api/admin-graphql/latest/objects/Customer), [Tax Exemptions Enum](https://shopify.dev/docs/api/admin-graphql/latest/enums/TaxExemption)

**Impact**:
- Configure tax exemption via Admin API, not Functions
- Tax calculation happens automatically
- No need to modify tax in pricing logic

**Assumption**: Tax exemption works correctly with member pricing (price is set, tax is calculated on that price, then exemption is applied).

---

### 6. **Cart Attributes Persist Through Checkout to Order**

**Constraint**: Cart attributes (custom key-value pairs) are copied to order attributes, providing an audit trail.

**Source**: [Cart API - Attributes](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage)

**Impact**:
- Can store original prices and applied rules in cart attributes
- These persist to order for support/finance queries
- Useful for traceability

**Assumption**: Cart attributes are reliable and won't be lost during checkout. If they are, we'll use order line item properties instead.

---

### 7. **Functions Cannot Make External API Calls**

**Constraint**: Shopify Functions run in a sandboxed environment and cannot make HTTP requests to external APIs.

**Source**: [Shopify Functions - Runtime](https://shopify.dev/docs/api/functions/latest)

**Impact**:
- All pricing logic must be self-contained in Functions
- Cannot fetch additional data from external services
- Must rely on metafields and cart/customer data only

**Assumption**: Metafields provide all necessary data. If we need external data, we'll pre-populate metafields via a background job.

---

### 8. **Guest Cart Becomes Customer Cart on Login**

**Constraint**: When a guest customer logs in, their cart is automatically associated with their customer account. Functions re-runs with customer context.

**Source**: [Cart API - Customer Association](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage)

**Impact**:
- Cart recalculation happens automatically on login
- Functions will re-run with customer metafields available
- Frontend should refresh cart display after login

**Assumption**: Cart recalculation is fast enough (<2 seconds) for good UX. If not, we'll show a loading state.

---

### 9. **Draft Orders Support Custom Prices**

**Constraint**: Draft orders (used for quotes/invoiced checkouts) support custom line item prices set via Admin API.

**Source**: [Draft Orders - Custom Prices](https://shopify.dev/changelog/set-custom-prices-in-draft-orders)

**Impact**:
- Draft orders bypass Functions (prices are manually set)
- Need separate logic for draft orders if using them
- Can set member pricing directly in draft order creation

**Assumption**: If using draft orders, we'll set member pricing at creation time via Admin API, not rely on Functions.

---

### 10. **POS Uses Different Checkout Flow**

**Constraint**: Shopify POS uses a different checkout system and may not trigger Functions the same way as online checkout.

**Source**: [POS API Documentation](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order)

**Impact**:
- POS orders may not have member pricing applied automatically
- May need separate POS app or manual price adjustment
- Consider if POS needs member pricing support

**Assumption**: If POS support is needed, we'll build a separate POS app or use manual price overrides. For now, we focus on online checkout.

---

## Unclear/Unknown Areas (with Assumptions)

### 1. **Functions Execution Time Limits**

**Unknown**: What is the maximum execution time for a Cart Transform Function?

**Assumption**: Functions should complete in <500ms. We'll optimize code and test with large carts (50+ items) to ensure performance.

**Fallback**: If Functions is too slow, we'll:
- Optimize metafield reads (batch if possible)
- Cache eligibility checks
- Consider splitting logic across multiple Functions

---

### 2. **Metafield Access Performance**

**Unknown**: How fast is metafield access in Functions? Is there caching?

**Assumption**: Metafield access is fast (<50ms per read). We'll test and monitor performance.

**Fallback**: If metafields are slow, we'll:
- Pre-populate cart attributes with metafield values
- Use cart attributes as cache
- Batch metafield reads if API supports it

---

### 3. **Price Rounding Behavior**

**Unknown**: How does Shopify handle currency rounding in Functions? What about multi-currency?

**Assumption**: Shopify handles rounding correctly. We'll work in smallest currency unit (cents) and let Shopify handle display formatting.

**Fallback**: If rounding issues occur, we'll:
- Test with various currencies
- Document expected rounding behavior
- Add validation to catch rounding discrepancies

---

### 4. **Discount Stacking Precedence**

**Unknown**: If member pricing is applied via Functions, and a discount code is also applied, what's the order of operations?

**Assumption**: Functions runs first (sets base price), then discount codes are applied. We'll test this combination.

**Fallback**: If stacking doesn't work as expected, we'll:
- Document the behavior
- Consider using Discount Functions instead of Cart Transform
- Define business rules for discount precedence

---

### 5. **Refund/Return Price Preservation**

**Unknown**: When refunding an order with member pricing, does the refund amount use the original price or member price?

**Assumption**: Refunds use the order line item price (member price if that's what was charged). We'll verify this in testing.

**Fallback**: If refunds don't work correctly, we'll:
- Document the behavior
- Consider manual refund adjustments
- Store original price in order attributes for reference

---

## Documentation References Used

1. [Shopify Functions - Cart Transform](https://shopify.dev/docs/api/functions/latest/cart-transform)
2. [Shopify Functions - Discounts](https://shopify.dev/docs/api/functions/latest/discount)
3. [Checkout UI Extensions](https://shopify.dev/docs/api/checkout-ui-extensions/latest)
4. [Shopify Scripts Deprecation](https://changelog.shopify.com/posts/shopify-scripts-deprecation)
5. [Metafield Types (Help Center)](https://help.shopify.com/en/manual/custom-data/metafields/metafield-definitions/metafield-types)
6. [Metafield Data Types (Dev)](https://shopify.dev/docs/apps/build/metafields/list-of-data-types)
7. [Customer Tax Exemption Fields](https://shopify.dev/docs/api/admin-graphql/latest/objects/Customer)
8. [Tax Exemptions Enum](https://shopify.dev/docs/api/admin-graphql/latest/enums/TaxExemption)
9. [Tax Overrides/Exemptions (Admin)](https://help.shopify.com/en/manual/taxes/tax-overrides)
10. [Draft Orders Custom Prices](https://shopify.dev/changelog/set-custom-prices-in-draft-orders)
11. [Storefront Cart Management](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage)

---

## Next Steps for Verification

1. **Performance Testing**
   - Test Functions execution time with large carts
   - Measure metafield access latency
   - Test with various currency/rounding scenarios

2. **Integration Testing**
   - Test discount code stacking
   - Test refund/return behavior
   - Test POS compatibility (if needed)

3. **Production Monitoring**
   - Monitor Functions execution metrics
   - Track price discrepancy alerts
   - Measure customer experience metrics

