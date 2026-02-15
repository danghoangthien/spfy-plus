import { PricingService } from '../../../src/domain/services/PricingService';
import { Customer } from '../../../src/domain/entities/Customer';
import { LineItem } from '../../../src/domain/entities/LineItem';
import { Money } from '../../../src/domain/value-objects/Money';
import { AppliedRule } from '../../../src/domain/value-objects/AppliedRule';

describe('PricingService', () => {
  let pricingService: PricingService;

  beforeEach(() => {
    pricingService = new PricingService();
  });

  describe('resolvePrice - missing memberPrice', () => {
    it('should fall back to base price when memberPrice is missing', () => {
      const customer = Customer.member('customer-1');
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        null, // No memberPrice
        1
      );

      const resolution = pricingService.resolvePrice(lineItem, customer);

      expect(resolution.effectivePrice.getAmountInDollars()).toBe(100);
      expect(resolution.appliedRule.rule).toBe(AppliedRule.MEMBER_PRICE_MISSING);
      expect(resolution.validation.hasMemberPrice).toBe(false);
    });
  });

  describe('resolvePrice - memberPrice higher than base price', () => {
    it('should reject memberPrice if higher than base price', () => {
      const customer = Customer.member('customer-1');
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100), // Base: $100
        null,
        Money.fromDollars(120), // Member: $120 (invalid - higher than base)
        1
      );

      const resolution = pricingService.resolvePrice(lineItem, customer);

      expect(resolution.effectivePrice.getAmountInDollars()).toBe(100); // Falls back to base
      expect(resolution.appliedRule.rule).toBe(AppliedRule.MEMBER_PRICE_INVALID);
      expect(resolution.validation.memberPriceValid).toBe(false);
    });
  });

  describe('resolvePrice - mixed cart scenarios', () => {
    it('should handle cart with some items having memberPrice and others not', () => {
      const customer = Customer.member('customer-1');
      
      const itemWithMemberPrice = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80), // Has member price
        1
      );

      const itemWithoutMemberPrice = new LineItem(
        'product-2',
        'variant-2',
        Money.fromDollars(50),
        null,
        null, // No member price
        1
      );

      const resolution1 = pricingService.resolvePrice(itemWithMemberPrice, customer);
      const resolution2 = pricingService.resolvePrice(itemWithoutMemberPrice, customer);

      expect(resolution1.effectivePrice.getAmountInDollars()).toBe(80);
      expect(resolution1.appliedRule.rule).toBe(AppliedRule.MEMBER_PRICE);

      expect(resolution2.effectivePrice.getAmountInDollars()).toBe(50);
      expect(resolution2.appliedRule.rule).toBe(AppliedRule.MEMBER_PRICE_MISSING);
    });
  });

  describe('resolvePrice - member + tax exempt combination', () => {
    it('should apply member pricing for tax-exempt member', () => {
      const customer = Customer.member('customer-1', true); // Member + tax exempt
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
      // Note: Tax exemption is handled separately by Shopify's tax system
      // This pricing engine only handles the price, not tax
    });
  });

  describe('resolvePrice - login after add to cart scenario', () => {
    it('should apply member pricing when customer logs in', () => {
      // Scenario: Guest adds item, then logs in as member
      const guestCustomer = Customer.guest();
      const memberCustomer = Customer.member('customer-1');

      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80),
        1
      );

      // Before login (guest)
      const guestResolution = pricingService.resolvePrice(lineItem, guestCustomer);
      expect(guestResolution.effectivePrice.getAmountInDollars()).toBe(100);
      expect(guestResolution.appliedRule.rule).toBe(AppliedRule.STANDARD_PRICE);

      // After login (member)
      const memberResolution = pricingService.resolvePrice(lineItem, memberCustomer);
      expect(memberResolution.effectivePrice.getAmountInDollars()).toBe(80);
      expect(memberResolution.appliedRule.rule).toBe(AppliedRule.MEMBER_PRICE);
    });
  });

  describe('resolvePrice - standard pricing', () => {
    it('should use standard price for non-member customer', () => {
      const customer = Customer.guest();
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80),
        1
      );

      const resolution = pricingService.resolvePrice(lineItem, customer);

      expect(resolution.effectivePrice.getAmountInDollars()).toBe(100);
      expect(resolution.appliedRule.rule).toBe(AppliedRule.STANDARD_PRICE);
    });
  });

  describe('resolvePrice - compare-at price handling', () => {
    it('should use compare-at price as original when available', () => {
      const customer = Customer.member('customer-1');
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100), // Base
        Money.fromDollars(120), // Compare-at
        Money.fromDollars(80), // Member
        1
      );

      const resolution = pricingService.resolvePrice(lineItem, customer);

      expect(resolution.originalPrice.getAmountInDollars()).toBe(120); // Compare-at
      expect(resolution.effectivePrice.getAmountInDollars()).toBe(80); // Member
      expect(resolution.getSavings().getAmountInDollars()).toBe(40); // $120 - $80
    });
  });

  describe('calculateLineTotal', () => {
    it('should calculate line total correctly', () => {
      const customer = Customer.member('customer-1');
      const lineItem = new LineItem(
        'product-1',
        'variant-1',
        Money.fromDollars(100),
        null,
        Money.fromDollars(80),
        3 // quantity
      );

      const resolution = pricingService.resolvePrice(lineItem, customer);
      const lineTotal = pricingService.calculateLineTotal(lineItem, resolution);

      expect(lineTotal.getAmountInDollars()).toBe(240); // $80 * 3
    });
  });

  describe('resolveCartPrices', () => {
    it('should resolve prices for entire cart', () => {
      const customer = Customer.member('customer-1');
      const lineItems = [
        new LineItem(
          'product-1',
          'variant-1',
          Money.fromDollars(100),
          null,
          Money.fromDollars(80),
          2
        ),
        new LineItem(
          'product-2',
          'variant-2',
          Money.fromDollars(50),
          null,
          null, // No member price
          1
        ),
      ];

      const cartResolution = pricingService.resolveCartPrices(lineItems, customer);

      expect(cartResolution.lineResolutions).toHaveLength(2);
      expect(cartResolution.subtotal.getAmountInDollars()).toBe(210); // $80*2 + $50*1
      expect(cartResolution.getAppliedRules()).toContain(AppliedRule.MEMBER_PRICE);
      expect(cartResolution.getAppliedRules()).toContain(AppliedRule.MEMBER_PRICE_MISSING);
    });

    it('should calculate total savings', () => {
      const customer = Customer.member('customer-1');
      const lineItems = [
        new LineItem(
          'product-1',
          'variant-1',
          Money.fromDollars(100),
          Money.fromDollars(120), // Compare-at
          Money.fromDollars(80),
          1
        ),
      ];

      const cartResolution = pricingService.resolveCartPrices(lineItems, customer);
      const totalSavings = cartResolution.getTotalSavings();

      expect(totalSavings.getAmountInDollars()).toBe(40); // $120 - $80
    });
  });
});

