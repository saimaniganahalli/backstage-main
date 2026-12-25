// The Backstage name in the header is also its menu: Models, Usage, Privacy, the keys, and which Backstage this is. Ship and Agents stay
// in view because they are used every day. A row with a key shows it, so the menu is also where keys are learned.
import { ChartNoAxesColumn, Check, ChevronDown, CircleQuestionMark, RefreshCw, Shield, SlidersHorizontal } from 'lucide-react';
import type { RefObject } from 'react';
import { Button, Menu } from '../components/graphical';
import { track } from './useFeed';
import { Keycaps } from './Keycaps';
import { useVersions } from './Update';

const named = (v: string) => `v${v}`;

export function More({ name, anchor, onModels, onUsage, onKeys, onPrivacy }: { name: string; anchor: RefObject<HTMLButtonElement | null>; onModels: () => void; onUsage: () => void; onKeys: () => void; onPrivacy: () => void }) {
  const { mine, running, available } = useVersions();
  return (
    <Menu.Root>
      <Menu.Trigger render={<Button id="moreBtn" ref={anchor} variant="ghost" className="brand" style={{ paddingInline: 'var(--space-xs)' }} aria-label={`${name} menu: Models, Usage, Privacy, keyboard shortcuts and updates`} title="Models, Usage, Privacy, shortcuts and updates" />}>
        {name}<ChevronDown size={14} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={8}>
          <Menu.Popup id="moreMenu" aria-label={name}>
            <Menu.Item id="modelsBtn" onClick={onModels}>
              <span className="more-row"><Menu.ItemContent icon={<SlidersHorizontal size={16} />}>Models</Menu.ItemContent><Keycaps keys="Shift M" /></span>
            </Menu.Item>
            {/* Its own page, in a new tab so this screen stays as it is. */}
            <Menu.Item id="usageBtn" nativeButton={false} onClick={onUsage} render={<a href="/usage" target="_blank" rel="noopener" />}>
              <span className="more-row"><Menu.ItemContent icon={<ChartNoAxesColumn size={16} />}>Usage</Menu.ItemContent><Keycaps keys="Shift U" /></span>
            </Menu.Item>
            <Menu.Item id="keysBtn" onClick={onKeys}>
              <span className="more-row"><Menu.ItemContent icon={<CircleQuestionMark size={16} />}>Keyboard shortcuts</Menu.ItemContent><Keycaps keys="?" /></span>
            </Menu.Item>
            <Menu.Item id="privacyBtn" onClick={onPrivacy}>
              <span className="more-row"><Menu.ItemContent icon={<Shield size={16} />}>Privacy</Menu.ItemContent></span>
            </Menu.Item>
            {(available || mine) && <Menu.Separator />}
            {/* A newer Backstage is running than the one this page came from: one press loads it. Otherwise the row just says which one this is. */}
            {available ? (
              <Menu.Item id="updateBtn" onClick={() => { track('update'); location.reload(); }}>
                <span className="more-row"><Menu.ItemContent icon={<RefreshCw size={16} />}>Update Backstage</Menu.ItemContent><span className="version new" id="versionNew">{named(running!)}</span></span>
              </Menu.Item>
            ) : mine ? (
              <div className="menu-foot" id="versionNow" role="presentation"><Check size={14} aria-hidden="true" /><span>Backstage <span id="versionPill">{named(mine)}</span>, up to date</span></div>
            ) : null}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
