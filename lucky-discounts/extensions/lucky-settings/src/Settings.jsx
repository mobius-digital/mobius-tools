import '@shopify/ui-extensions/preact';
import {render} from 'preact';
import {useState} from 'preact/hooks';

// Settings for one "Lucky club ladder" discount (LUCKYMAIL, the list code, Black Friday).
// The ladder itself ($50 off 2 clubs, $100 off 3+) is fixed in the function; the only
// thing that differs per discount is how many clubs earn the free towel + divot tool.
export default async () => {
  render(<Settings />, document.body);
};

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

  async function save() {
    await shopify.applyMetafieldChange({
      type: 'updateMetafield',
      namespace: '$app',
      key: 'function-configuration',
      valueType: 'json',
      value: JSON.stringify({...saved, giftMinClubs: Math.max(1, Number(giftMin) || 1)}),
    });
  }

  return (
    <s-function-settings
      onSubmit={(event) => event.waitUntil(save())}
      onReset={() => setGiftMin(String(saved.giftMinClubs ?? 1))}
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
        </s-stack>
      </s-section>
    </s-function-settings>
  );
}
