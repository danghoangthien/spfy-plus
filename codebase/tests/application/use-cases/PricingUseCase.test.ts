import { PricingUseCase } from '../../../src/application/use-cases/PricingUseCase';
import { PricingService } from '../../../src/domain/services/PricingService';
import { PricingInputDTO } from '../../../src/application/dtos/PricingDTO';
import { AppliedRule } from '../../../src/domain/value-objects/AppliedRule';

describe('PricingUseCase', () => {
  let pricingUseCase: PricingUseCase;

  beforeEach(() => {
    const pricingService = new PricingService();
    pricingUseCase = new PricingUseCase(pricingService);
  });

  describe('calculatePrices', () => {
    it('should calculate prices for cart with member customer', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000, // $100 in cents
            compareAtPrice: 12000, // $120 in cents
            memberPrice: 8000, // $80 in cents
            quantity: 2,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.lineResolutions).toHaveLength(1);
      expect(output.lineResolutions[0].unitPrice.effective).toBe(8000);
      expect(output.lineResolutions[0].unitPrice.original).toBe(12000);
      expect(output.lineResolutions[0].lineTotal).toBe(16000); // $80 * 2
      expect(output.lineResolutions[0].appliedRule).toBe(AppliedRule.MEMBER_PRICE);
      expect(output.subtotal).toBe(16000);
    });

    it('should handle missing memberPrice', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            quantity: 1,
            // No memberPrice
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.lineResolutions[0].appliedRule).toBe(AppliedRule.MEMBER_PRICE_MISSING);
      expect(output.validationOutcomes[0].hasMemberPrice).toBe(false);
    });

    it('should handle invalid memberPrice (higher than base)', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            memberPrice: 12000, // Invalid - higher than base
            quantity: 1,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.lineResolutions[0].appliedRule).toBe(AppliedRule.MEMBER_PRICE_INVALID);
      expect(output.validationOutcomes[0].memberPriceValid).toBe(false);
      expect(output.lineResolutions[0].unitPrice.effective).toBe(10000); // Falls back to base
    });

    it('should handle mixed cart', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            memberPrice: 8000,
            quantity: 1,
          },
          {
            productId: 'product-2',
            variantId: 'variant-2',
            basePrice: 5000,
            // No memberPrice
            quantity: 2,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.lineResolutions).toHaveLength(2);
      expect(output.lineResolutions[0].appliedRule).toBe(AppliedRule.MEMBER_PRICE);
      expect(output.lineResolutions[1].appliedRule).toBe(AppliedRule.MEMBER_PRICE_MISSING);
      expect(output.subtotal).toBe(18000); // $80 + $50*2
    });

    it('should handle member + tax exempt combination', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: true,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            memberPrice: 8000,
            quantity: 1,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.lineResolutions[0].appliedRule).toBe(AppliedRule.MEMBER_PRICE);
      expect(output.customer.isTaxExempt).toBe(true);
      // Note: Tax exemption is handled by Shopify's tax system, not this engine
    });

    it('should provide display fields for "was X, now Y"', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            compareAtPrice: 12000,
            memberPrice: 8000,
            quantity: 1,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.displayFields[0].originalPrice).toBe(12000);
      expect(output.displayFields[0].effectivePrice).toBe(8000);
      expect(output.displayFields[0].showOriginal).toBe(true);
    });

    it('should calculate total savings', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            compareAtPrice: 12000,
            memberPrice: 8000,
            quantity: 1,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.totalSavings).toBe(4000); // $120 - $80 = $40
    });

    it('should handle guest customer (non-member)', () => {
      const input: PricingInputDTO = {
        customer: {
          id: 'guest',
          isClubMember: false,
          isTaxExempt: false,
        },
        lineItems: [
          {
            productId: 'product-1',
            variantId: 'variant-1',
            basePrice: 10000,
            memberPrice: 8000, // Even if memberPrice exists, guest doesn't get it
            quantity: 1,
          },
        ],
      };

      const output = pricingUseCase.calculatePrices(input);

      expect(output.lineResolutions[0].appliedRule).toBe(AppliedRule.STANDARD_PRICE);
      expect(output.lineResolutions[0].unitPrice.effective).toBe(10000);
    });
  });

  describe('login after add to cart scenario', () => {
    it('should show different prices before and after login', () => {
      const lineItem = {
        productId: 'product-1',
        variantId: 'variant-1',
        basePrice: 10000,
        memberPrice: 8000,
        quantity: 1,
      };

      // Before login (guest)
      const guestInput: PricingInputDTO = {
        customer: {
          id: 'guest',
          isClubMember: false,
          isTaxExempt: false,
        },
        lineItems: [lineItem],
      };

      const guestOutput = pricingUseCase.calculatePrices(guestInput);
      expect(guestOutput.lineResolutions[0].appliedRule).toBe(AppliedRule.STANDARD_PRICE);
      expect(guestOutput.lineResolutions[0].unitPrice.effective).toBe(10000);

      // After login (member)
      const memberInput: PricingInputDTO = {
        customer: {
          id: 'customer-1',
          isClubMember: true,
          isTaxExempt: false,
        },
        lineItems: [lineItem],
      };

      const memberOutput = pricingUseCase.calculatePrices(memberInput);
      expect(memberOutput.lineResolutions[0].appliedRule).toBe(AppliedRule.MEMBER_PRICE);
      expect(memberOutput.lineResolutions[0].unitPrice.effective).toBe(8000);

      // Describe how Shopify state updates/recalculates
      // In Shopify, when a guest logs in:
      // 1. Cart is associated with customer account
      // 2. Shopify Functions (Cart Transform) re-runs with customer context
      // 3. Functions reads customer metafields (isClubMember)
      // 4. Functions applies member pricing to eligible items
      // 5. Cart API returns updated prices
      // 6. Frontend updates UI to show new prices
    });
  });
});

