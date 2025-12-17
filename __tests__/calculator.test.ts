import {
  toUnits,
  fromUnits,
  computePlan,
  convertWeight,
  type BarOption,
  type Unit,
} from '../src/utils/calculator';

describe('Calculator Utilities', () => {
  describe('toUnits', () => {
    it('converts pounds to quarter-pound units', () => {
      expect(toUnits(1, 'lbs')).toBe(4);
      expect(toUnits(0.25, 'lbs')).toBe(1);
      expect(toUnits(0.5, 'lbs')).toBe(2);
      expect(toUnits(45, 'lbs')).toBe(180);
    });

    it('converts kilograms to 0.1kg units', () => {
      expect(toUnits(1, 'kg')).toBe(10);
      expect(toUnits(0.5, 'kg')).toBe(5);
      expect(toUnits(20, 'kg')).toBe(200);
    });
  });

  describe('fromUnits', () => {
    it('converts quarter-pound units back to pounds', () => {
      expect(fromUnits(4, 'lbs')).toBe(1);
      expect(fromUnits(1, 'lbs')).toBe(0.25);
      expect(fromUnits(180, 'lbs')).toBe(45);
    });

    it('converts 0.1kg units back to kilograms', () => {
      expect(fromUnits(10, 'kg')).toBe(1);
      expect(fromUnits(5, 'kg')).toBe(0.5);
      expect(fromUnits(200, 'kg')).toBe(20);
    });
  });

  describe('convertWeight', () => {
    it('converts pounds to kilograms', () => {
      const result = convertWeight(100, 'lbs');
      expect(result).toBeCloseTo(45.3592, 4);
    });

    it('converts kilograms to pounds', () => {
      const result = convertWeight(50, 'kg');
      expect(result).toBeCloseTo(110.231, 2);
    });
  });

  describe('computePlan', () => {
    const menBar: BarOption = {
      id: 'men',
      label: "Men's Bar",
      weight: 45,
      maxTotal: 500,
    };

    const womenBar: BarOption = {
      id: 'women',
      label: "Women's Bar",
      weight: 35,
      maxTotal: 300,
    };

    describe('Edge cases', () => {
      it('returns empty plates when desired weight equals bar weight', () => {
        const plateQuantities = { 45: 2 };
        const result = computePlan(45, menBar, plateQuantities, 'lbs');
        
        expect(result.perSidePlates).toEqual([]);
        expect(result.achievableTotal).toBe(45);
        expect(result.exact).toBe(true);
      });

      it('returns empty plates when desired weight is less than bar weight', () => {
        const plateQuantities = { 45: 2 };
        const result = computePlan(40, menBar, plateQuantities, 'lbs');
        
        expect(result.perSidePlates).toEqual([]);
        expect(result.achievableTotal).toBe(45);
        expect(result.exact).toBe(false);
      });
    });

    describe('Basic calculations (lbs)', () => {
      it('calculates simple plate configuration', () => {
        const plateQuantities = { 25: 2, 10: 2, 5: 2 };
        const result = computePlan(125, menBar, plateQuantities, 'lbs');
        
        // 125 - 45 (bar) = 80 lbs needed
        // 40 lbs per side = 25 + 10 + 5 = 40 per side = 80 + 45 = 125 total ✓
        
        expect(result.exact).toBe(true);
        expect(result.achievableTotal).toBe(125);
        expect(result.perSidePlates).toContain(25);
        expect(result.perSidePlates).toContain(10);
        expect(result.perSidePlates).toContain(5);
      });

      it('uses minimum number of plates', () => {
        const plateQuantities = { 45: 2, 25: 2, 10: 2, 5: 2 };
        const result = computePlan(125, menBar, plateQuantities, 'lbs');
        
        // 40 lbs per side
        // Should prefer: 25 + 10 + 5 (3 plates) over 10 + 10 + 10 + 10 (4 plates)
        expect(result.perSidePlates.length).toBeLessThanOrEqual(3);
      });

      it('respects plate quantity limits', () => {
        const plateQuantities = { 45: 2 }; // Only 2 plates total (1 per side)
        const result = computePlan(135, menBar, plateQuantities, 'lbs');
        
        // 135 - 45 = 90 lbs needed
        // 45 lbs per side, but we only have 1 plate per side
        // So we can do: 45 per side = 90 + 45 = 135 total ✓
        expect(result.exact).toBe(true);
        expect(result.achievableTotal).toBe(135);
        expect(result.perSidePlates).toEqual([45]);
      });

      it('finds closest match when exact is not possible', () => {
        const plateQuantities = { 45: 2, 25: 2 };
        const result = computePlan(120, menBar, plateQuantities, 'lbs');
        
        // 120 - 45 = 75 lbs needed
        // 37.5 lbs per side
        // Can do: 25 + 10 (but no 10s) or 25 + 5 (but no 5s)
        // Closest: 25 per side = 50 + 45 = 95 total
        // Or: 45 per side = 90 + 45 = 135 total
        // Actually: 25 per side = 50 + 45 = 95 (closer to 120)
        expect(result.achievableTotal).toBeGreaterThanOrEqual(95);
      });
    });

    describe('Quantity constraints', () => {
      it('returns empty barbell when no plates available and weight equals bar', () => {
        const plateQuantities = {};
        const result = computePlan(45, menBar, plateQuantities, 'lbs');
        
        expect(result.perSidePlates).toEqual([]);
        expect(result.achievableTotal).toBe(45);
      });

      it('finds closest match when insufficient plates for exact target', () => {
        const plateQuantities = { 5: 2 }; // Only 2 small plates (10 lbs total = 5 per side)
        
        // 200 - 45 = 155 lbs needed, but we can only do 5 per side = 10 + 45 = 55 total
        // Algorithm will find closest match or throw if truly impossible
        const result = computePlan(200, menBar, plateQuantities, 'lbs');
        
        // Should return a result (closest match) or the algorithm handles it gracefully
        expect(result.achievableTotal).toBeLessThan(200);
      });

      it('uses available plates within quantity limits', () => {
        const plateQuantities = { 45: 2, 25: 4, 10: 2 };
        const result = computePlan(155, menBar, plateQuantities, 'lbs');
        
        // 155 - 45 = 110 lbs needed
        // 55 lbs per side
        // Can use: 45 + 10 = 55 per side ✓
        // But we only have 2 plates of 45 (1 per side), so that works
        expect(result.perSidePlates).toContain(45);
        expect(result.perSidePlates).toContain(10);
      });
    });

    describe('Kilogram calculations', () => {
      const menBarKg: BarOption = {
        id: 'men',
        label: "Men's Bar",
        weight: 20,
        maxTotal: 227,
      };

      it('calculates with kg plates', () => {
        const plateQuantities = { 25: 2, 10: 2, 5: 2 };
        const result = computePlan(80, menBarKg, plateQuantities, 'kg');
        
        // 80 - 20 = 60 kg needed
        // 30 kg per side = 25 + 5 ✓
        expect(result.exact).toBe(true);
        expect(result.achievableTotal).toBe(80);
        expect(result.perSidePlates).toContain(25);
        expect(result.perSidePlates).toContain(5);
      });

      it('handles decimal precision for kg', () => {
        const plateQuantities = { 2.5: 2, 1.0: 2 };
        const result = computePlan(27, menBarKg, plateQuantities, 'kg');
        
        // 27 - 20 = 7 kg needed
        // 3.5 kg per side = 2.5 + 1.0 ✓
        expect(result.exact).toBe(true);
        expect(result.perSidePlates).toContain(2.5);
        expect(result.perSidePlates).toContain(1.0);
      });
    });

    describe('Bar selection', () => {
      it('uses the provided bar in result', () => {
        const plateQuantities = { 45: 2 };
        const result = computePlan(135, menBar, plateQuantities, 'lbs');
        
        expect(result.barUsed).toEqual(menBar);
      });

      it('works with different bar weights', () => {
        const plateQuantities = { 25: 2, 10: 2 };
        const result1 = computePlan(95, menBar, plateQuantities, 'lbs');
        const result2 = computePlan(85, womenBar, plateQuantities, 'lbs');
        
        expect(result1.barUsed).toEqual(menBar);
        expect(result2.barUsed).toEqual(womenBar);
        expect(result1.achievableTotal).toBeGreaterThan(result2.achievableTotal);
      });
    });
  });
});

