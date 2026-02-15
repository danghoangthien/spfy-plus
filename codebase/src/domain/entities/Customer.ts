/**
 * Customer Entity
 * Represents a customer with eligibility flags
 */
export class Customer {
  constructor(
    public readonly id: string,
    public readonly isClubMember: boolean,
    public readonly isTaxExempt: boolean
  ) {}

  /**
   * Create a guest customer (non-member, not tax exempt)
   */
  static guest(): Customer {
    return new Customer('guest', false, false);
  }

  /**
   * Create a member customer
   */
  static member(id: string, isTaxExempt: boolean = false): Customer {
    return new Customer(id, true, isTaxExempt);
  }

  /**
   * Check if customer is eligible for member pricing
   */
  isEligibleForMemberPricing(): boolean {
    return this.isClubMember;
  }

  /**
   * Check if customer is eligible for VAT exemption
   */
  isEligibleForTaxExemption(): boolean {
    return this.isTaxExempt;
  }
}

