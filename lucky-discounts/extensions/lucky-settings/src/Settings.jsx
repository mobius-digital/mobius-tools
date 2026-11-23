import '@shopify/ui-extensions/preact';
import {render} from 'preact';
import {useState} from 'preact/hooks';

// Settings for one "Lucky club ladder" discount (LUCKYMAIL, the list code, Black Friday).
// The ladder itself ($50 off 2 clubs, $100 off 3+) is fixed in the function; the only
// thing that differs per discount is how many clubs earn the free towel + divot tool.
export default async () => {
  render(<Settings />, document.body);
};

// Nov 22 2026: VIP early access (Tue Nov 24). Ticked = the discount only works for carts the
// password page on /pages/black-friday flagged (cart attribute lg_vip), and it also gives the
// Black Friday club prices, polos + hats buy one get one, and 25% off accessories.
const P = (n) => 'gid://shopify/Product/' + n;
const VIP = {
  vipFirstDay: true,
  freeGifts: false,
  bogo: true,
  gearPercent: 25,
  priceTo: [
    {product: P(8882491162901), to: 169},
    {product: P(8973333496085), to: 169},
    {product: P(9226792304917), to: 169},
    {product: P(9583978905877), titleHas: 'Black', to: 99},
  ],
};
const VIP_KEYS = Object.keys(VIP);

function readConfig() {
  const mf = shopify.data.metafields.find((m) => m.key === 'function-configuration');
  try {
    return mf?.value ? JSON.parse(mf.value) : {};
  } catch {
    return {};
  }
}

function Settings() {
  const saved = readConfig();
  const [giftMin, setGiftMin] = useState(String(saved.giftMinClubs ?? 1));
  const [vip, setVip] = useState(!!saved.vipFirstDay);

  async function save() {
    await shopify.applyMetafieldChange({
      type: 'updateMetafield',
      namespace: '$app',
      key: 'function-configuration',
      valueType: 'json',
      value: JSON.stringify(withVip({...saved, giftMinClubs: Math.max(1, Number(giftMin) || 1)}, vip)),
    });
  }

  return (
    <s-function-settings
      onSubmit={(event) => event.waitUntil(save())}
      onReset={() => { setGiftMin(String(saved.giftMinClubs ?? 1)); setVip(!!saved.vipFirstDay); }}
    >
      <s-section heading="Club ladder">
        <s-stack gap="base">
          <s-paragraph>$50 off 2 clubs, $100 off 3 or more. Clubs are products tagged club.</s-paragraph>
          <s-number-field
            label="Clubs needed for the free towel and divot tool"
            value={giftMin}
            min={1}
            max={3}
            step={1}
            onChange={(event) => setGiftMin(event.currentTarget.value)}
          />
          <s-checkbox
            label="VIP day: until Wed Nov 25 12am only password-page VIPs get it (with BF club prices, polos + hats BOGO, 25% accessories); then everyone"
            checked={vip}
            onChange={(event) => setVip(event.currentTarget.checked)}
          />
        </s-stack>
      </s-section>
    </s-function-settings>
  );
}

function withVip(config, on) {
  const out = {...config};
  VIP_KEYS.concat(['requireAttribute']).forEach((k) => delete out[k]);
  return on ? {...out, ...VIP} : out;
}
