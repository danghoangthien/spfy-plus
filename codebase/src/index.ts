import { PricingService } from './domain/services/PricingService';
import { PricingUseCase } from './application/use-cases/PricingUseCase';
import { Customer } from './domain/entities/Customer';
import { LineItem } from './domain/entities/LineItem';
import { Money } from './domain/value-objects/Money';

/**
 * Example usage of the pricing engine
 */
function main() {
  // Initialize services
  const pricingService = new PricingService();
  const pricingUseCase = new PricingUseCase(pricingService);

  // Example: Member customer with member pricing
  const memberCustomer = Customer.member('customer-123', false);
  const lineItem = new LineItem(
    'product-1',
    'variant-1',
    Money.fromDollars(100), // $100 base price
    Money.fromDollars(120), // $120 compare-at
    Money.fromDollars(80), // $80 member price
    2 // quantity
  );

  const result = pricingUseCase.calculateLineItemPrice(memberCustomer, lineItem);
  console.log('Pricing Result:', JSON.stringify(result, null, 2));
}

if (require.main === module) {
  main();
}

export { PricingService, PricingUseCase, Customer, LineItem, Money };

