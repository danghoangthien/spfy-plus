# Backend Pricing Enforcement

## Overview

This document describes how the **pricing decision engine** (implemented in Track A) integrates with Shopify Functions to enforce prices at checkout and order creation. The pricing engine provides the business logic, while Shopify Functions (Cart Transform) applies that logic server-side to ensure prices are correct and secure.

## Architecture

The pricing decision engine (implemented in `src/domain/services/PricingService.ts`) provides the core business logic. This logic is then integrated into **Shopify Functions (Cart Transform)**, which runs on Shopify's edge infrastructure. This ensures:

1. **Single Source of Truth**: Prices are calculated server-side using the pricing engine
2. **Security**: Customers cannot manipulate prices via frontend
3. **Consistency**: Same logic applies to cart, checkout, and order creation
4. **Auditability**: All price modifications are logged and traceable
5. **Reusability**: The pricing engine can be used in multiple contexts (Functions, API, admin tools)
6. **Performance**: Optimized for batch processing of cart items

## Shopify Function Implementation

### Integration with Pricing Engine

The Shopify Function integrates with our pricing decision engine. The engine's `PricingService` provides the core logic, while the Function adapts it to Shopify's data structures.

### Function Structure

```typescript
// shopify-function/src/cart-transform.ts

import {
  CartTransform,
  CartLineTransform,
  Input,
  Output,
} from "@shopify/functions";
// Note: In production, you would import the pricing engine logic
// import { PricingService } from "@your-package/domain/services/PricingService";
// import { Customer } from "@your-package/domain/entities/Customer";
// import { LineItem } from "@your-package/domain/entities/LineItem";
// import { Money } from "@your-package/domain/value-objects/Money";

/**
 * Cart Transform Function
 * Enforces member pricing at cart/checkout level using the pricing engine
 * 
 * This function adapts Shopify's data structures to work with our pricing engine
 */
export const transform = async (
  input: Input<CartTransform>
): Promise<Output<CartTransform>> => {
  const { cart, customer } = input;

  // Step 1: Convert Shopify customer to domain Customer entity
  const domainCustomer = convertToDomainCustomer(customer);

  // Step 2: Convert Shopify line items to domain LineItem entities
  // All conversions happen in batch
  const domainLineItems = cart.lines.map((line) => convertToDomainLineItem(line));

  // Step 3: Use pricing engine to resolve prices for entire cart at once
  // Resolves all prices in a single batch operation
  const pricingService = new PricingService();
  const cartResolution = pricingService.resolveCartPrices(domainLineItems, domainCustomer);
  
  // Step 4: Transform resolved prices back to Shopify format
  const transformedLines = cart.lines.map((line, index) => {
    const lineResolution = cartResolution.lineResolutions[index];
    return transformLineItemForShopify(line, lineResolution.priceResolution);
  });

  // Step 5: Preserve original prices in cart attributes for audit trail
  const attributes = preserveOriginalPrices(cart, transformedLines);

  return {
    operations: [
      {
        update: {
          cart: {
            lines: transformedLines,
            attributes: attributes,
          },
        },
      },
    ],
  };
};

/**
 * Convert Shopify customer to domain Customer entity
 * This adapter bridges Shopify's data structure to our domain model
 */
function convertToDomainCustomer(
  shopifyCustomer: ShopifyCustomer | null
): Customer {
  if (!shopifyCustomer) {
    return Customer.guest();
  }

  // Read customer metafields
  const isClubMember =
    shopifyCustomer.metafields?.find(
      (m) => m.namespace === "custom" && m.key === "isClubMember"
    )?.value === "true";

  const isTaxExempt =
    shopifyCustomer.metafields?.find(
      (m) => m.namespace === "custom" && m.key === "isTaxExempt"
    )?.value === "true";

  return new Customer(
    shopifyCustomer.id,
    isClubMember || false,
    isTaxExempt || false
  );
}

/**
 * Convert Shopify line item to domain LineItem entity
 * 
 * Performance Note: In Shopify Functions, metafields are already included
 * in the cart data structure. All metafields are fetched in a single cart query.
 */
function convertToDomainLineItem(shopifyLine: CartLine): LineItem {
  const product = shopifyLine.merchandise.product;
  const variant = shopifyLine.merchandise;

  // Read product metafield (memberPrice)
  // Metafields are already included in the cart data (no additional query)
  const memberPriceMetafield = product.metafields?.find(
    (m) => m.namespace === "custom" && m.key === "memberPrice"
  );

  const basePrice = new Money(parseInt(variant.price.amount));
  const compareAtPrice = variant.compareAtPrice
    ? new Money(parseInt(variant.compareAtPrice.amount))
    : null;
  const memberPrice = memberPriceMetafield
    ? new Money(Math.round(parseFloat(memberPriceMetafield.value) * 100))
    : null;

  return new LineItem(
    product.id,
    variant.id,
    basePrice,
    compareAtPrice,
    memberPrice,
    shopifyLine.quantity
  );
}

/**
 * Resolve price using pricing engine logic
 * In production, this would call PricingService.resolvePrice()
 */
function resolvePrice(
  lineItem: LineItem,
  customer: Customer
): PriceResolution {
  // This is pseudocode - in production, use the actual PricingService
  // const pricingService = new PricingService();
  // return pricingService.resolvePrice(lineItem, customer);
  
  // Simplified inline version for illustration:
  const originalPrice = lineItem.getOriginalPrice();
  const basePrice = lineItem.basePrice;
  
  if (customer.isEligibleForMemberPricing() && lineItem.hasMemberPrice()) {
    if (lineItem.isMemberPriceValid()) {
      return {
        originalPrice: originalPrice.getAmount(),
        effectivePrice: lineItem.memberPrice!.getAmount(),
        appliedRules: ["MEMBER_PRICE"],
      };
    } else {
      return {
        originalPrice: originalPrice.getAmount(),
        effectivePrice: basePrice.getAmount(),
        appliedRules: ["MEMBER_PRICE_INVALID"],
      };
    }
  }
  
  if (customer.isEligibleForMemberPricing() && !lineItem.hasMemberPrice()) {
    return {
      originalPrice: originalPrice.getAmount(),
      effectivePrice: basePrice.getAmount(),
      appliedRules: ["MEMBER_PRICE_MISSING"],
    };
  }
  
  return {
    originalPrice: originalPrice.getAmount(),
    effectivePrice: basePrice.getAmount(),
    appliedRules: ["STANDARD_PRICE"],
  };
}

/**
 * Transform line item for Shopify Functions output
 */
function transformLineItemForShopify(
  shopifyLine: CartLine,
  priceResolution: PriceResolution
): CartLineTransform {
  // If member pricing applies, update the line item price
  if (priceResolution.appliedRules.includes("MEMBER_PRICE")) {
    return {
      update: {
        id: shopifyLine.id,
        cost: {
          amountPerQuantity: {
            amount: priceResolution.effectivePrice.toString(),
          },
        },
        attributes: [
          {
            key: "_original_price",
            value: priceResolution.originalPrice.toString(),
          },
          {
            key: "_applied_rule",
            value: "MEMBER_PRICE",
          },
          {
            key: "_member_price_used",
            value: "true",
          },
        ],
      },
    };
  }

  // No price change needed
  return {
    update: {
      id: shopifyLine.id,
      attributes: [
        {
          key: "_original_price",
          value: priceResolution.originalPrice.toString(),
        },
        {
          key: "_applied_rule",
          value: priceResolution.appliedRules[0] || "STANDARD_PRICE",
        },
      ],
    },
  };
}

// Note: The actual pricing logic is now in the PricingService class
// See: src/domain/services/PricingService.ts
// The above functions show how to adapt Shopify data to use the pricing engine

/**
 * Preserve original prices in cart attributes for audit trail
 */
function preserveOriginalPrices(
  cart: Cart,
  transformedLines: CartLineTransform[]
): CartAttribute[] {
  const attributes: CartAttribute[] = [];

  // Copy existing attributes
  if (cart.attributes) {
    attributes.push(...cart.attributes);
  }

  // Add pricing metadata
  attributes.push({
    key: "_pricing_engine_version",
    value: "1.0.0",
  });

  attributes.push({
    key: "_pricing_applied_at",
    value: new Date().toISOString(),
  });

  // Store summary of applied rules
  const appliedRules = transformedLines
    .map((line) => {
      const ruleAttr = line.update?.attributes?.find(
        (a) => a.key === "_applied_rule"
      );
      return ruleAttr?.value || "STANDARD_PRICE";
    })
    .filter((rule, index, self) => self.indexOf(rule) === index); // Unique

  attributes.push({
    key: "_applied_rules_summary",
    value: JSON.stringify(appliedRules),
  });

  return attributes;
}

// Type definitions (Shopify Functions types)
// Note: These are simplified - actual Shopify Functions types are more complex

interface ShopifyCustomer {
  id: string;
  metafields?: Array<{
    namespace: string;
    key: string;
    value: string;
  }>;
}

interface CartLine {
  id: string;
  quantity: number;
  merchandise: {
    id: string;
    product: {
      id: string;
      metafields?: Array<{
        namespace: string;
        key: string;
        value: string;
      }>;
    };
    price: {
      amount: string;
    };
    compareAtPrice?: {
      amount: string;
    };
  };
}

interface PriceResolution {
  originalPrice: number;
  effectivePrice: number;
  appliedRules: string[];
}
```

## VAT Exemption Handling

VAT exemption is handled by Shopify's native tax system, not in the Function. We configure it via Admin API:

```typescript
// admin-service/src/tax-exemption.ts

import { AdminApiClient } from "@shopify/admin-api-client";

/**
 * Configure customer tax exemption via Admin API
 */
export async function configureTaxExemption(
  adminClient: AdminApiClient,
  customerId: string,
  isExempt: boolean
): Promise<void> {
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
        userErrors {
          field
          message
        }
      }
    }
  `;

  const response = await adminClient.request(mutation, {
    variables: {
      id: `gid://shopify/Customer/${customerId}`,
      exemptions: isExempt ? ["EXEMPT_ALL"] : [],
    },
  });

  if (response.data?.customerUpdate?.userErrors?.length > 0) {
    throw new Error(
      `Failed to update tax exemption: ${JSON.stringify(
        response.data.customerUpdate.userErrors
      )}`
    );
  }
}
```

## Price Enforcement Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    Customer Action                          │
│  (Add to cart, Update quantity, Proceed to checkout)       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│              Shopify Functions (Cart Transform)             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  1. Read customer metafields (isClubMember)         │   │
│  │  2. Read product metafields (memberPrice)           │   │
│  │  3. Calculate effective price                       │   │
│  │  4. Update line item prices                        │   │
│  │  5. Preserve original prices in attributes         │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                    Shopify Tax System                       │
│  - Reads customer.taxExemptions                            │
│  - Applies VAT exemption automatically                      │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│              Cart / Checkout / Order                        │
│  - Final prices locked                                      │
│  - Audit trail preserved in attributes                      │
│  - Order line items contain final prices                    │
└─────────────────────────────────────────────────────────────┘
```

## Guaranteeing UI-Storefront Consistency

### Strategy

1. **Single Source of Truth: Pricing Engine**
   - The pricing decision engine (`PricingService`) is the single source of truth
   - Both UI and Functions use the same engine logic
   - UI can call the engine via API to display prices
   - Functions uses the engine to enforce prices

2. **Shared Business Logic**
   - Pricing rules are defined once in the domain layer
   - Both frontend API and Functions use the same `PricingService`
   - Ensures consistency between display and enforcement

3. **Validation Layer**
   - Frontend calculates prices using the pricing engine (via API)
   - Functions enforces prices using the same engine
   - If there's a mismatch, Functions wins (it's the source of truth at checkout)
   - Log warnings for any discrepancies

4. **Cart Recalculation**
   - After login, frontend triggers cart update
   - Functions re-runs with updated customer context
   - Pricing engine recalculates with new eligibility
   - Frontend refreshes to show updated prices

### Integration Pattern

```typescript
// Example: How the pricing engine integrates with different contexts

// 1. In Shopify Functions (Cart Transform)
const pricingService = new PricingService();
const cartResolution = pricingService.resolveCartPrices(domainLineItems, domainCustomer);
// Apply prices to Shopify cart

// 2. In REST API (for frontend display)
app.post('/api/pricing/calculate', async (req, res) => {
  const pricingUseCase = new PricingUseCase(new PricingService());
  const result = pricingUseCase.calculatePrices(req.body);
  res.json(result); // Returns displayFields for UI
});

// 3. In Admin Tools (for validation/reporting)
const pricingService = new PricingService();
const validationOutcomes = cartResolution.getValidationOutcomes();
// Show admin which products have invalid memberPrice
```

### Pseudocode: Price Validation

```typescript
// Frontend validation (optional, for monitoring)
// Frontend calls pricing engine API, compares with Functions-enforced prices
async function validatePriceConsistency(
  productId: string,
  expectedPrice: number
): Promise<boolean> {
  // Fetch current cart from Shopify
  const cart = await fetch("/cart.js").then((r) => r.json());

  // Find matching line item
  const lineItem = cart.items.find(
    (item) => item.product_id === productId
  );

  if (!lineItem) return true; // Item not in cart yet

  // Compare expected (from pricing engine API) vs actual (from Functions)
  const actualPrice = lineItem.price;
  const matches = Math.abs(expectedPrice - actualPrice) < 1; // Allow 1 cent difference for rounding

  if (!matches) {
    // Log warning for monitoring
    console.warn("Price mismatch detected", {
      productId,
      expectedPrice, // From pricing engine API
      actualPrice,   // From Functions (source of truth)
    });

    // In production, send to monitoring service
    // monitoringService.logPriceMismatch({ ... });
  }

  return matches;
}
```

## Error Handling & Fallbacks

### Function Execution Failures

If the Function fails to execute:
- Shopify falls back to standard pricing (no member discount)
- Order can still be completed (never block checkout)
- Error is logged for investigation
- Customer sees standard pricing (graceful degradation)

### Missing Metafields

If metafields are missing:
- `memberPrice` missing → fall back to base price
- `isClubMember` missing → assume false (non-member)
- Log warnings for data quality issues

### Invalid Data

If metafield data is invalid:
- `memberPrice` > `basePrice` → use base price, log warning
- Invalid boolean values → default to false
- Log all invalid data for admin review

## Testing Strategy

### Unit Tests (Pricing Engine)

The pricing engine has comprehensive unit tests in `tests/domain/services/PricingService.test.ts`:

```typescript
describe("PricingService", () => {
  it("should apply member price when customer is member and memberPrice exists", () => {
    const customer = Customer.member('customer-1');
    const lineItem = new LineItem(
      'product-1',
      'variant-1',
      Money.fromDollars(100),
      null,
      Money.fromDollars(80),
      1
    );
    
    const resolution = pricingService.resolvePrice(lineItem, customer);
    
    expect(resolution.effectivePrice.getAmountInDollars()).toBe(80);
    expect(resolution.appliedRule.rule).toBe(AppliedRule.MEMBER_PRICE);
  });

  // See tests/domain/services/PricingService.test.ts for all test cases
});
```

### Integration Tests (Shopify Functions)

When integrating with Shopify Functions, test the adapter layer:

```typescript
describe("Shopify Functions Integration", () => {
  it("should convert Shopify customer to domain Customer", () => {
    const shopifyCustomer = {
      id: 'customer-123',
      metafields: [
        { namespace: 'custom', key: 'isClubMember', value: 'true' }
      ]
    };
    
    const domainCustomer = convertToDomainCustomer(shopifyCustomer);
    
    expect(domainCustomer.isClubMember).toBe(true);
  });

  it("should apply pricing engine results to Shopify cart", () => {
    // Test that pricing engine output is correctly transformed
    // to Shopify Functions CartLineTransform format
  });
});
```

### Integration Tests

1. **End-to-End Cart Flow**
   - Add product as guest → prices are standard
   - Login as member → cart updates with member pricing
   - Proceed to checkout → prices match cart
   - Complete order → order prices match checkout

2. **VAT Exemption Flow**
   - Add product as VAT-exempt customer
   - Checkout shows no VAT
   - Order record shows VAT exemption applied

## Monitoring & Observability

### Key Metrics

1. **Function Execution**
   - Execution time (p50, p95, p99)
   - Error rate
   - Price modifications count

2. **Price Discrepancies**
   - Frontend vs backend price mismatches
   - Invalid memberPrice occurrences
   - Missing metafield occurrences

3. **Business Metrics**
   - Member pricing usage rate
   - Average discount amount
   - Cart abandonment after login

### Logging

```typescript
// Example logging in Function
function logPriceModification(
  lineItemId: string,
  originalPrice: number,
  effectivePrice: number,
  rule: string
) {
  console.log(JSON.stringify({
    event: "price_modification",
    lineItemId,
    originalPrice,
    effectivePrice,
    rule,
    timestamp: new Date().toISOString(),
  }));
}
```

## Deployment Considerations

1. **Pricing Engine Package**
   - Package the pricing engine as an npm package
   - Version it separately from Functions code
   - Use semantic versioning
   - Import in both Functions and API services

2. **Function Versioning**
   - Use semantic versioning
   - Store version in cart attributes
   - Support rollback if issues occur
   - Track which version of pricing engine is used

3. **Feature Flags**
   - Enable/disable member pricing per customer segment
   - Gradual rollout (10% → 50% → 100%)
   - A/B testing support
   - Can be implemented in pricing engine or Functions layer

4. **Safe Rollout**
   - Deploy pricing engine package first
   - Test in staging environment
   - Deploy Functions with pricing engine integration
   - Shadow mode (log but don't apply)
   - Monitor metrics before full rollout

5. **Code Reuse**
   - Same pricing engine used in:
     - Shopify Functions (price enforcement)
     - REST API (price display)
     - Admin tools (validation, reporting)
   - Ensures consistency across all contexts

