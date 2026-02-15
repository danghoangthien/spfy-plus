/**
 * Applied Rule Enum
 * Represents the pricing rule that was applied
 */
export enum AppliedRule {
  STANDARD_PRICE = 'STANDARD_PRICE',
  MEMBER_PRICE = 'MEMBER_PRICE',
  MEMBER_PRICE_MISSING = 'MEMBER_PRICE_MISSING',
  MEMBER_PRICE_INVALID = 'MEMBER_PRICE_INVALID',
}

/**
 * Applied Rule Value Object
 * Provides additional context about applied rules
 */
export class AppliedRuleVO {
  constructor(
    public readonly rule: AppliedRule,
    public readonly reason?: string
  ) {}

  static standard(): AppliedRuleVO {
    return new AppliedRuleVO(AppliedRule.STANDARD_PRICE);
  }

  static memberPrice(): AppliedRuleVO {
    return new AppliedRuleVO(AppliedRule.MEMBER_PRICE);
  }

  static memberPriceMissing(): AppliedRuleVO {
    return new AppliedRuleVO(
      AppliedRule.MEMBER_PRICE_MISSING,
      'Customer is a member but product does not have memberPrice metafield'
    );
  }

  static memberPriceInvalid(reason: string): AppliedRuleVO {
    return new AppliedRuleVO(AppliedRule.MEMBER_PRICE_INVALID, reason);
  }

  toString(): string {
    return this.rule;
  }
}

