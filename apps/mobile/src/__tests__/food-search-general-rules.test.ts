import { describe, expect, it } from '@jest/globals';
import { searchFoodsStructured } from '../lib/catalog';

describe('Food search general cooking-method & spelling/plural rules', () => {
  it('matches cooked forms for cooking words like grilled, roasted, baked, broiled, boiled', () => {
    const grilledSalmon = searchFoodsStructured('grilled salmon');
    expect(grilledSalmon.items.length).toBeGreaterThan(0);
    expect(
      grilledSalmon.items.slice(0, 3).some((it) => /salmon/i.test(it.displayName ?? it.name)),
    ).toBe(true);

    for (const q of [
      'roasted chicken',
      'boiled egg',
      'baked potato',
      'broiled fish',
      'pan-fried paneer',
    ]) {
      const res = searchFoodsStructured(q);
      expect(res.items.length).toBeGreaterThan(0);
    }
  });

  it('never lets cooking words override fried rice / steamed rice and keeps lone "pan" clean', () => {
    const friedRice = searchFoodsStructured('fried rice');
    expect(
      friedRice.items.slice(0, 3).some((it) => /fried rice/i.test(it.displayName ?? it.name)),
    ).toBe(true);

    const steamedRice = searchFoodsStructured('steamed rice');
    expect(
      steamedRice.items
        .slice(0, 3)
        .some((it) => /steamed.*rice|rice.*steamed/i.test(it.displayName ?? it.name)),
    ).toBe(true);

    const lonePan = searchFoodsStructured('pan');
    expect(
      lonePan.items
        .slice(0, 5)
        .some((it) => /chicken \(liver|sausage|turkey \(ground/i.test(it.displayName ?? it.name)),
    ).toBe(false);
  });

  it('handles spelling and plural variants cleanly without dead ends', () => {
    const pairs: Array<[string, RegExp]> = [
      ['donut', /donut|doughnut/i],
      ['doughnut', /donut|doughnut/i],
      ['yoghurt', /yogurt|yoghurt|curd/i],
      ['omelet', /omelette|omelet/i],
      ['aubergine', /eggplant|baingan|aubergine/i],
      ['choley', /chole|chana|chickpea/i],
      ['chaawal', /rice|chawal/i],
      ['sabji', /sabzi|sabji|bhaji|curry/i],
      ['samosas', /samosa/i],
      ['rotis', /roti/i],
      ['berries', /berry|berries/i],
    ];

    for (const [query, re] of pairs) {
      const res = searchFoodsStructured(query);
      expect(res.items.length).toBeGreaterThan(0);
      expect(
        res.items
          .slice(0, 3)
          .some((it) =>
            re.test(`${it.displayName ?? ''} ${it.name} ${(it.aliases ?? []).join(' ')}`),
          ),
      ).toBe(true);
    }
  });
});
