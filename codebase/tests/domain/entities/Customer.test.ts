import { Customer } from '../../../src/domain/entities/Customer';

describe('Customer', () => {
  describe('guest', () => {
    it('should create guest customer', () => {
      const customer = Customer.guest();

      expect(customer.id).toBe('guest');
      expect(customer.isClubMember).toBe(false);
      expect(customer.isTaxExempt).toBe(false);
    });
  });

  describe('member', () => {
    it('should create member customer', () => {
      const customer = Customer.member('customer-1');

      expect(customer.id).toBe('customer-1');
      expect(customer.isClubMember).toBe(true);
      expect(customer.isTaxExempt).toBe(false);
    });

    it('should create tax-exempt member customer', () => {
      const customer = Customer.member('customer-1', true);

      expect(customer.isClubMember).toBe(true);
      expect(customer.isTaxExempt).toBe(true);
    });
  });

  describe('isEligibleForMemberPricing', () => {
    it('should return true for member customer', () => {
      const customer = Customer.member('customer-1');
      expect(customer.isEligibleForMemberPricing()).toBe(true);
    });

    it('should return false for guest customer', () => {
      const customer = Customer.guest();
      expect(customer.isEligibleForMemberPricing()).toBe(false);
    });
  });

  describe('isEligibleForTaxExemption', () => {
    it('should return true for tax-exempt customer', () => {
      const customer = Customer.member('customer-1', true);
      expect(customer.isEligibleForTaxExemption()).toBe(true);
    });

    it('should return false for non-tax-exempt customer', () => {
      const customer = Customer.member('customer-1', false);
      expect(customer.isEligibleForTaxExemption()).toBe(false);
    });
  });
});

