# Shopify Plus Pricing & VAT Logic - Track A Implementation

## Overview

This is a **Backend/Architecture heavy** implementation (Track A) for the Shopify Plus pricing and VAT logic challenge. It provides a pricing decision engine built with TypeScript following Domain-Driven Design (DDD) principles.

## Features

✅ **Pricing Decision Engine**
- Calculates effective prices based on customer eligibility
- Handles member pricing with validation
- Supports compare-at pricing
- Provides display fields for "was X, now Y" messaging

✅ **Comprehensive Unit Tests**
- Missing memberPrice scenarios
- Invalid memberPrice (higher than base) handling
- Mixed cart scenarios
- Login-after-add-to-cart flow
- Member + tax exempt combination

✅ **Domain-Driven Design**
- Clean architecture with domain, application layers
- Value objects for type safety
- Domain services for business logic

## Project Structure

```
codebase/
├── src/
│   ├── domain/                    # Domain Layer
│   │   ├── entities/             # Customer, LineItem
│   │   ├── value-objects/         # Money, PriceResolution, AppliedRule
│   │   ├── services/             # PricingService
│   │   └── errors/                # DomainError, ValidationError
│   ├── application/               # Application Layer
│   │   ├── dtos/                  # PricingDTO (input/output)
│   │   └── use-cases/            # PricingUseCase
│   └── index.ts                   # Entry point
├── tests/                         # Unit tests
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   └── services/
│   └── application/
│       └── use-cases/
├── package.json
├── tsconfig.json
├── jest.config.js
└── README.md
```

## Installation

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Build TypeScript
npm run build
```

## Usage

### Basic Example

```typescript
import { PricingService } from './domain/services/PricingService';
import { PricingUseCase } from './application/use-cases/PricingUseCase';
import { Customer } from './domain/entities/Customer';
import { LineItem } from './domain/entities/LineItem';
import { Money } from './domain/value-objects/Money';

// Initialize
const pricingService = new PricingService();
const pricingUseCase = new PricingUseCase(pricingService);

// Create customer
const customer = Customer.member('customer-123', false);

// Create line item
const lineItem = new LineItem(
  'product-1',
  'variant-1',
  Money.fromDollars(100),  // Base price: $100
  Money.fromDollars(120),  // Compare-at: $120
  Money.fromDollars(80),   // Member price: $80
  2                         // Quantity: 2
);

// Calculate price
const result = pricingUseCase.calculateLineItemPrice(customer, lineItem);
console.log(result);
```

### Using DTOs (Recommended)

```typescript
import { PricingUseCase } from './application/use-cases/PricingUseCase';
import { PricingService } from './domain/services/PricingService';
import { PricingInputDTO } from './application/dtos/PricingDTO';

const pricingUseCase = new PricingUseCase(new PricingService());

const input: PricingInputDTO = {
  customer: {
    id: 'customer-123',
    isClubMember: true,
    isTaxExempt: false,
  },
  lineItems: [
    {
      productId: 'product-1',
      variantId: 'variant-1',
      basePrice: 10000,        // $100 in cents
      compareAtPrice: 12000,   // $120 in cents (optional)
      memberPrice: 8000,       // $80 in cents (optional)
      quantity: 2,
    },
  ],
};

const output = pricingUseCase.calculatePrices(input);
console.log(output);
```

## Output Structure

The pricing engine returns:

```typescript
{
  lineResolutions: [
    {
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 2,
      unitPrice: {
        original: 12000,    // in cents
        effective: 8000,    // in cents
      },
      lineTotal: 16000,     // in cents ($80 * 2)
      appliedRule: 'MEMBER_PRICE',
      savings: 8000,        // in cents ($40 * 2)
    }
  ],
  subtotal: 16000,          // in cents
  totalSavings: 8000,       // in cents
  appliedRules: ['MEMBER_PRICE'],
  validationOutcomes: [
    {
      productId: 'product-1',
      hasMemberPrice: true,
      memberPriceValid: true,
      appliedRule: 'MEMBER_PRICE',
    }
  ],
  displayFields: [
    {
      productId: 'product-1',
      originalPrice: 12000,  // for "was X"
      effectivePrice: 8000, // for "now Y"
      showOriginal: true,
      appliedRule: 'MEMBER_PRICE',
    }
  ]
}
```

## Test Scenarios

All required test scenarios are covered:

### 1. Missing memberPrice
```typescript
// Customer is member but product has no memberPrice
// Result: Falls back to base price, appliedRule = MEMBER_PRICE_MISSING
```

### 2. memberPrice higher than base price
```typescript
// memberPrice = $120, basePrice = $100
// Result: Rejected, falls back to base price, appliedRule = MEMBER_PRICE_INVALID
```

### 3. Mixed cart
```typescript
// Some items have memberPrice, others don't
// Result: Each item resolved independently
```

### 4. Login after add to cart
```typescript
// Guest adds item → logs in as member
// Result: Prices recalculated with member pricing
// See: tests/application/use-cases/PricingUseCase.test.ts
```

### 5. Member + tax exempt combination
```typescript
// Customer is both member and tax-exempt
// Result: Member pricing applied (tax handled separately by Shopify)
```

## Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test PricingService.test.ts

# Run with coverage
npm run test:coverage
```

## Architecture

### Domain Layer
- **Entities**: `Customer`, `LineItem` - Core business objects
- **Value Objects**: `Money`, `PriceResolution`, `AppliedRule` - Immutable value types
- **Services**: `PricingService` - Core pricing logic

### Application Layer
- **DTOs**: Input/output data transfer objects
- **Use Cases**: `PricingUseCase` - Application orchestration

### Design Principles
- **Domain-Driven Design**: Business logic in domain layer
- **Type Safety**: Strong typing with TypeScript
- **Immutability**: Value objects are immutable
- **Testability**: All logic is unit tested

## Integration with Shopify

This pricing engine is designed to be used in:

1. **Shopify Functions** (Cart Transform)
   - Server-side price enforcement
   - Runs on every cart update
   - Ensures checkout prices match

2. **Backend API**
   - REST/GraphQL endpoint
   - Called by storefront to display prices
   - Returns display fields for UI

3. **Admin Tools**
   - Price validation
   - Bulk price updates
   - Reporting and analytics

## Cross-Track Requirement

See `storefront-example.md` for a small storefront rendering example showing how "was X, now Y" is displayed using the pricing engine's output.

## Next Steps for Production

1. **API Integration**
   - Create REST/GraphQL API wrapper
   - Add authentication and rate limiting
   - Implement caching layer

2. **Shopify Functions Integration**
   - Port logic to Shopify Functions runtime
   - Handle Shopify-specific data structures
   - Add logging and monitoring

3. **Performance Optimization**
   - Batch processing for large carts
   - Caching of price resolutions
   - Async processing for complex scenarios

4. **Monitoring & Observability**
   - Log all price calculations
   - Track validation failures
   - Monitor performance metrics

## Dependencies

- **TypeScript**: Type safety and modern JavaScript features
- **Jest**: Testing framework
- **ts-jest**: TypeScript support for Jest

## License

ISC
