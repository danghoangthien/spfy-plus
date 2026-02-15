# Shopify Plus Pricing & VAT Logic - Architecture Proposal

## Executive Summary

This proposal outlines a comprehensive architecture for implementing member pricing and VAT exemption logic in a Shopify Plus environment. The solution leverages Shopify Functions for server-side price enforcement, Storefront API for dynamic pricing display, and a custom theme implementation for seamless user experience across product pages, cart, and checkout.

---

## A) Technical Approach

### Where Price Enforcement Happens

The real selling price must be enforced at multiple points in the customer journey to ensure consistency:

1. **Product Page (PDP)**: Display logic only - shows member pricing when eligible, but doesn't enforce
2. **Cart API**: Shopify Functions (Cart Transform) enforces member pricing when cart is updated
3. **Checkout**: Shopify Functions ensures final prices match cart prices
4. **Order Record**: Prices are locked at checkout completion, stored in order line items

### Shopify Extension Points & APIs

#### 1. **Shopify Functions - Cart Transform** (Primary Enforcement)
- **Purpose**: Server-side price modification at cart/checkout level
- **Location**: Runs on Shopify's edge infrastructure
- **When**: Every cart update, checkout load, and order creation
- **Why**: This is the only reliable way to enforce custom pricing that persists through checkout and into orders
- **Reference**: [Cart Transform Functions](https://shopify.dev/docs/api/functions/latest/cart-transform)

#### 2. **Storefront API** (Data Retrieval)
- **Purpose**: Fetch product metafields (memberPrice) and customer metafields (isClubMember, isTaxExempt)
- **Location**: Theme JavaScript / AJAX calls
- **When**: On product page load, cart updates, after login
- **Why**: Required to read metafield data that isn't available in standard Liquid objects
- **Reference**: [Storefront API](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api)

#### 3. **Customer Account API** (Tax Exemption)
- **Purpose**: Set customer tax exemption status
- **Location**: Admin app or backend service
- **When**: When customer eligibility changes
- **Why**: Shopify's native tax exemption system handles VAT exemption correctly
- **Reference**: [Customer Tax Exemption](https://shopify.dev/docs/api/admin-graphql/latest/objects/Customer)

#### 4. **Checkout UI Extensions** (Display Enhancement)
- **Purpose**: Show "original vs member price" in checkout
- **Location**: Checkout extension app
- **When**: Checkout page load
- **Why**: Checkout is platform-controlled; extensions are the only way to customize display
- **Reference**: [Checkout UI Extensions](https://shopify.dev/docs/api/checkout-ui-extensions/latest)

#### 5. **Theme Liquid + JavaScript** (Storefront Display)
- **Purpose**: Display pricing, handle cart updates, manage login state
- **Location**: Theme templates and assets
- **When**: Product page, cart page, after login
- **Why**: Primary user-facing interface for price display and cart management

### Customer Journey Logic Flow

```
┌─────────────────┐
│  Product Page   │ → Display member price if eligible (read-only)
└────────┬────────┘
         │ Add to Cart
         ▼
┌─────────────────┐
│   Cart Update   │ → Shopify Function enforces member price
└────────┬────────┘
         │ Guest Login
         ▼
┌─────────────────┐
│  Cart Recalc    │ → Function re-evaluates eligibility, updates prices
└────────┬────────┘
         │ Proceed to Checkout
         ▼
┌─────────────────┐
│    Checkout     │ → Function finalizes prices, tax exemption applied
└────────┬────────┘
         │ Complete Order
         ▼
┌─────────────────┐
│  Order Record   │ → Prices locked, audit trail preserved
└─────────────────┘
```

---

## B) High-Level Architecture

### Component Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Storefront Layer                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ Product Page │  │   Cart Page  │  │  Checkout UI │           │
│  │  (Liquid)    │  │   (Liquid)   │  │  Extension   │           │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘           │
│         │                 │                 │                   │
│         └─────────────────┴─────────────────┘                   │
│                           │                                     │
│                    ┌──────▼──────┐                              │
│                    │  Theme JS   │                              │
│                    │  (Cart API) │                              │
│                    └──────┬──────┘                              │
└───────────────────────────┼─────────────────────────────────────┘
                            │
                            │ Storefront API
                            │ (Metafields)
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│                    Shopify Platform                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Shopify Functions (Cart Transform)                │  │
│  │  ┌────────────────────────────────────────────────────┐   │  │
│  │  │  Pricing Decision Engine                           │   │  │
│  │  │  - Read customer metafields (isClubMember)         │   │  │
│  │  │  - Read product metafields (memberPrice)           │   │  │
│  │  │  - Apply member pricing logic                       │   │  │
│  │  │  - Preserve original price in cart attributes      │   │  │
│  │  └────────────────────────────────────────────────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Shopify Tax System                                │  │
│  │  - Reads customer.taxExemptions                          │  │
│  │  - Applies VAT exemption automatically                    │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Cart / Checkout / Order                          │  │
│  │  - Stores final prices                                   │  │
│  │  - Maintains audit trail                                 │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                            │
                            │ Admin API
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│                    Admin / Backend Service                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Customer Eligibility Service                             │  │
│  │  - Updates customer metafields (isClubMember, isTaxExempt)│  │
│  │  - Sets customer.taxExemptions via Admin API             │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Product Management                                       │  │
│  │  - Sets product.metafields.memberPrice                    │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### Responsibilities by Layer

#### Storefront/Theme/UI
- Display original price and member price (when applicable)
- Fetch customer/product metafields via Storefront API
- Handle cart updates via Cart API
- Trigger cart recalculation after login
- Show VAT exemption messaging

#### Server-Side Pricing Enforcement (Shopify Functions)
- Read customer eligibility (isClubMember metafield)
- Read product memberPrice metafield
- Apply member pricing to cart line items
- Preserve original price in cart note/attributes for display
- Ensure price consistency cart → checkout → order

#### App/Service Components
- Customer eligibility management (Admin API)
- Product metafield management (Admin API)
- Tax exemption configuration (Admin API)
- Monitoring and logging

#### Data Consistency
- **Cart → Checkout**: Shopify Functions runs on both, ensuring same prices
- **Checkout → Order**: Prices are locked at order creation
- **Original Price Preservation**: Stored in `cart.note` or custom attributes for audit trail

---

## C) Main Logic Flow

### Pseudocode: Eligibility Determination

```typescript
function determineEligibility(customer: Customer): Eligibility {
  const isClubMember = customer.metafields?.isClubMember === true;
  const isTaxExempt = customer.metafields?.isTaxExempt === true;
  
  return {
    isClubMember,
    isTaxExempt,
    // Tax exemption is handled by Shopify's native system
    // via customer.taxExemptions field
  };
}
```

### Pseudocode: Price Resolution

```typescript
function resolvePrice(
  product: Product,
  eligibility: Eligibility
): PriceResolution {
  const basePrice = product.price;
  const compareAtPrice = product.compareAtPrice; // Optional
  const memberPrice = product.metafields?.memberPrice; // Optional
  
  // Determine original price (for display)
  const originalPrice = compareAtPrice || basePrice;
  
  // Determine effective price
  let effectivePrice = basePrice;
  let appliedRules: string[] = [];
  
  if (eligibility.isClubMember && memberPrice) {
    // Validate memberPrice is not higher than base price
    if (memberPrice <= basePrice) {
      effectivePrice = memberPrice;
      appliedRules.push('MEMBER_PRICE');
    } else {
      // Invalid memberPrice - log warning, fall back to base
      logWarning('memberPrice higher than basePrice', { productId: product.id });
      appliedRules.push('MEMBER_PRICE_INVALID');
    }
  }
  
  // If no memberPrice exists, fall back to standard pricing
  if (!memberPrice && eligibility.isClubMember) {
    appliedRules.push('MEMBER_PRICE_MISSING');
  }
  
  return {
    originalPrice,        // For "was X" display
    effectivePrice,        // For "now Y" display and cart total
    compareAtPrice,        // Campaign price if exists
    appliedRules,
    validation: {
      hasMemberPrice: !!memberPrice,
      memberPriceValid: !memberPrice || memberPrice <= basePrice,
    }
  };
}
```

### Pseudocode: Original Price Preservation

```typescript
// In Shopify Function (Cart Transform)
function transformCart(cart: Cart, customer: Customer): Cart {
  const eligibility = determineEligibility(customer);
  
  for (const lineItem of cart.lines) {
    const product = lineItem.merchandise.product;
    const priceResolution = resolvePrice(product, eligibility);
    
    // Store original price in cart attributes for display
    const originalPriceKey = `original_price_${lineItem.id}`;
    cart.attributes[originalPriceKey] = priceResolution.originalPrice.toString();
    
    // Apply member price if eligible
    if (priceResolution.appliedRules.includes('MEMBER_PRICE')) {
      lineItem.cost.amountPerQuantity.amount = 
        priceResolution.effectivePrice.toString();
      
      // Store applied rule for audit
      cart.attributes[`rule_${lineItem.id}`] = 'MEMBER_PRICE';
    }
  }
  
  return cart;
}
```

### Pseudocode: VAT Exemption Application

```typescript
// VAT exemption is handled by Shopify's native tax system
// We configure it via Admin API, not in Functions

// In Admin Service (Backend)
async function configureTaxExemption(customerId: string, isExempt: boolean) {
  const mutation = `
    mutation updateCustomerTaxExemption($id: ID!, $exemptions: [TaxExemption!]!) {
      customerUpdate(input: {
        id: $id,
        taxExemptions: $exemptions
      }) {
        customer {
          id
          taxExemptions
        }
      }
    }
  `;
  
  await adminApi.request(mutation, {
    id: customerId,
    exemptions: isExempt ? ['EXEMPT_ALL'] : []
  });
}

// In Shopify Function - we don't modify tax, just ensure price is correct
// Tax calculation happens automatically based on customer.taxExemptions
```

---

## D) Data Flow & Traceability

### Data Passed Between Layers

#### Storefront → Cart
- **Product ID**: Identifies which product
- **Variant ID**: Identifies specific variant
- **Quantity**: Number of items
- **Cart Attributes**: Can store original price, applied rules (optional, but Functions can read)

#### Cart → Checkout
- **Line Item Prices**: Modified by Shopify Function
- **Cart Attributes**: Preserved (original prices, applied rules)
- **Customer Context**: Automatically available to Functions

#### Checkout → Order
- **Final Prices**: Locked in order line items
- **Order Attributes**: Copied from cart attributes
- **Tax Totals**: Calculated by Shopify based on exemption status

### Traceability: "Why did this customer get this price?"

#### Audit Trail Components

1. **Order Line Item Properties**
   - `_original_price`: Original price before member discount
   - `_applied_rule`: Rule applied (e.g., "MEMBER_PRICE")
   - `_member_price_used`: Boolean flag

2. **Order Attributes**
   - `_pricing_engine_version`: Version of pricing logic
   - `_customer_eligibility`: Snapshot of eligibility at order time
   - `_applied_rules_summary`: JSON of all rules applied

3. **Customer Metafields** (Historical)
   - `isClubMember`: Eligibility at time of order
   - `isTaxExempt`: Tax exemption status

4. **Product Metafields**
   - `memberPrice`: Price used (if applicable)

#### Support Query Example

```sql
-- Pseudocode for support query
SELECT 
  order.id,
  order.created_at,
  line_item.product_id,
  line_item.price,                    -- Final price charged
  line_item.properties._original_price, -- Original price
  line_item.properties._applied_rule,   -- Why discount applied
  customer.metafields.isClubMember,     -- Eligibility at order time
  product.metafields.memberPrice        -- Member price available
FROM orders
WHERE order.id = 'ORDER_ID';
```

---

## E) Trade-offs, Risks, and Mitigations

### Risks & Mitigations

#### 1. **Mismatched Prices (Storefront vs Checkout)**

**Risk**: Storefront shows member price, but checkout shows standard price (or vice versa)

**Mitigation**:
- Always use Shopify Functions for price enforcement (single source of truth)
- Storefront display is informational only; Functions enforces actual price
- Add integration tests: add to cart as guest → login as member → verify prices match
- Monitor price discrepancies via logging in Functions

**Monitoring**:
- Log all price modifications in Functions
- Alert if storefront-calculated price differs from Functions-calculated price by > threshold

#### 2. **Stale Cart State After Login**

**Risk**: Guest adds items, logs in, but cart doesn't recalculate member pricing

**Mitigation**:
- Trigger cart recalculation via Cart API after login
- Use `cartUpdate` mutation to touch cart (triggers Functions)
- Add JavaScript listener for login events
- Fallback: Show message "Your cart has been updated with member pricing"

**Monitoring**:
- Track cart update events after login
- Alert if cart doesn't update within X seconds of login

#### 3. **Discount Stacking with Other Promos**

**Risk**: Member pricing stacks incorrectly with discount codes or automatic promotions

**Mitigation**:
- Define precedence rules: Member pricing is base price, then apply other discounts
- Test combinations: member price + discount code, member price + automatic discount
- Consider using Shopify Functions Discount (instead of Cart Transform) if stacking is complex
- Document expected behavior in admin guide

**Monitoring**:
- Log all applied discounts per order
- Alert if unexpected discount combinations occur

#### 4. **Rounding Issues**

**Risk**: Currency rounding causes price mismatches (e.g., £19.99 vs £20.00)

**Mitigation**:
- Use Shopify's native money handling (always work in smallest currency unit)
- Round at final calculation step only
- Test with various currencies and edge cases (e.g., 0.01 differences)

**Monitoring**:
- Compare calculated vs actual prices (should match exactly)
- Alert on rounding discrepancies

#### 5. **VAT Display Issues**

**Risk**: Confusion about whether prices shown are VAT-inclusive or exclusive

**Mitigation**:
- Always show "including VAT" or "excluding VAT" labels
- For VAT-exempt customers, show "VAT-exempt" messaging
- Use consistent formatting across all pages
- Test with VAT-exempt and non-exempt customers

**Monitoring**:
- A/B test price display formats
- Track customer support tickets related to pricing confusion

#### 6. **Missing/Invalid Metafields**

**Risk**: `memberPrice` missing or invalid (e.g., higher than base price)

**Mitigation**:
- Validate metafields on product creation/update (Admin app)
- Fallback logic: if `memberPrice` invalid, use base price
- Log warnings for invalid data
- Admin dashboard to identify products with missing/invalid memberPrice

**Monitoring**:
- Alert on products with invalid memberPrice
- Track fallback usage (how often we use base price instead of memberPrice)

#### 7. **Performance with Large Carts**

**Risk**: Functions execution time increases with cart size, causing slow checkout

**Mitigation**:
- Optimize Functions code (avoid nested loops, cache metafield reads)
- Set execution timeout limits
- Test with 50+ line items
- Consider batching metafield reads if possible

**Monitoring**:
- Track Functions execution time
- Alert if execution time > threshold (e.g., 500ms)

### Safe Rollout Strategy

1. **Feature Flags**
   - Enable member pricing per customer segment (beta testers first)
   - Gradual rollout: 10% → 50% → 100% of eligible customers

2. **Shadow Mode**
   - Log what prices would be, but don't apply them initially
   - Compare shadow prices vs actual prices
   - Roll out after validation period

3. **Fallback Behavior**
   - If Functions fails, fall back to standard pricing (never block checkout)
   - Log all failures for investigation
   - Alert on Functions error rate > threshold

4. **Monitoring Dashboard**
   - Real-time view of member pricing usage
   - Price discrepancy alerts
   - Functions execution metrics

---

## F) Performance Considerations

### Bottlenecks

#### 1. **Metafield Access**
- **Issue**: Reading metafields via Storefront API adds latency
- **Mitigation**:
  - Cache metafields in theme JavaScript (session storage)
  - Use GraphQL batch queries to fetch multiple metafields at once
  - Consider storing frequently accessed metafields in cart attributes

#### 2. **Cart Recalculation**
- **Issue**: Every cart update triggers Functions execution
- **Mitigation**:
  - Debounce rapid cart updates in frontend
  - Optimize Functions code (minimize API calls)
  - Use cart attributes to cache eligibility (recalculate only on login/logout)

#### 3. **Functions Execution Time**
- **Issue**: Functions run on every cart/checkout operation
- **Mitigation**:
  - Keep Functions code minimal and efficient
  - Avoid external API calls from Functions
  - Test with large carts (50+ items) to identify bottlenecks

#### 4. **Storefront API Rate Limits**
- **Issue**: Too many metafield queries can hit rate limits
- **Mitigation**:
  - Batch GraphQL queries
  - Cache responses in browser session storage
  - Use CDN caching for product data where possible

### Optimization Strategies

#### For Large Carts (50+ items)

1. **Batch Metafield Reads**
   ```graphql
   # Single query for all products in cart
   query getCartProductMetafields($ids: [ID!]!) {
     nodes(ids: $ids) {
       ... on Product {
         id
         metafield(namespace: "custom", key: "memberPrice") {
           value
         }
       }
     }
   }
   ```

2. **Cache Eligibility in Cart Attributes**
   ```typescript
   // Store eligibility in cart to avoid re-checking
   cart.attributes.customer_is_member = eligibility.isClubMember.toString();
   cart.attributes.eligibility_checked_at = Date.now().toString();
   ```

3. **Lazy Load Member Prices**
   - Only fetch memberPrice when customer is logged in and isClubMember = true
   - Guest users don't need memberPrice data

4. **Functions Optimization**
   - Read customer metafield once per cart transformation
   - Use early returns for non-member customers
   - Minimize attribute writes (only write when price changes)

---

## Next Steps for Production Implementation

1. **Phase 1: Foundation**
   - Set up Shopify Functions development environment
   - Create metafield definitions (memberPrice, isClubMember, isTaxExempt)
   - Implement basic Cart Transform Function

2. **Phase 2: Storefront Integration**
   - Update theme to display member pricing
   - Implement cart recalculation on login
   - Add VAT exemption messaging

3. **Phase 3: Testing & Validation**
   - End-to-end testing of all scenarios
   - Performance testing with large carts
   - Integration with discount codes and promotions

4. **Phase 4: Monitoring & Rollout**
   - Set up logging and monitoring
   - Gradual feature flag rollout
   - Customer support training

5. **Phase 5: Optimization**
   - Performance tuning based on metrics
   - Caching strategy refinement
   - Admin tooling for metafield management

