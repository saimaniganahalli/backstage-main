# Component specifications

Each theme below includes a focused specification for every component in Graphical's preview catalog. Specifications combine the preview's resolved values with anatomy, geometry, state, and composition rules. Authored refinements are part of the target, not optional suggestions. Read the relevant files when building individual components; read every entry when setting up the full library.

Both setup choices include all specifications. When the full library is selected, components/graphical/ also contains the actual preview components, their shared styling runtime, styles.css, and the current theme.ts snapshot. Use that implementation directly and follow the component setup in base-ui.md; specifications explain and verify it, not replace it. The theme-and-skills choice includes no component source or component dependency installation; build or style components as needed. Follow the selected setup in GUI.md when present.

For a full installation, track every component below as implemented, reused and verified, or blocked with a concrete reason, and provide its import path. Also check the receiving version's [official Base UI catalog](https://base-ui.com/llms.txt) for supported additions; disclose components without a Graphical preview specification instead of claiming a verified visual match. Utility providers and hooks are integration tools, not standalone visual components.

Preserve the supplied assets and resolved styles. Free fallbacks can change appearance and must be disclosed. Honor the receiving app's dependency and review policies; only claim visual parity for what was actually verified.

## ALOI Labs

[Theme foundations](themes/aloi-labs.md) · [Effective assignment tables](themes/aloi-labs-components.md)

- [Accordion](components/aloi-labs/accordion.md)
- [Alert dialog](components/aloi-labs/alert-dialog.md)
- [Autocomplete](components/aloi-labs/autocomplete.md)
- [Avatar](components/aloi-labs/avatar.md)
- [Button](components/aloi-labs/button.md)
- [Checkbox](components/aloi-labs/checkbox.md)
- [Checkbox group](components/aloi-labs/checkbox-group.md)
- [Collapsible](components/aloi-labs/collapsible.md)
- [Combobox](components/aloi-labs/combobox.md)
- [Context menu](components/aloi-labs/context-menu.md)
- [Dialog](components/aloi-labs/dialog.md)
- [Drawer](components/aloi-labs/drawer.md)
- [Field](components/aloi-labs/field.md)
- [Fieldset](components/aloi-labs/fieldset.md)
- [Form](components/aloi-labs/form.md)
- [Menu](components/aloi-labs/menu.md)
- [Menubar](components/aloi-labs/menubar.md)
- [Meter](components/aloi-labs/meter.md)
- [Navigation menu](components/aloi-labs/navigation-menu.md)
- [Number field](components/aloi-labs/number-field.md)
- [OTP field](components/aloi-labs/otp-field.md)
- [Popover](components/aloi-labs/popover.md)
- [Preview card](components/aloi-labs/preview-card.md)
- [Progress](components/aloi-labs/progress.md)
- [Radio](components/aloi-labs/radio.md)
- [Radio group](components/aloi-labs/radio-group.md)
- [Scroll area](components/aloi-labs/scroll-area.md)
- [Select](components/aloi-labs/select.md)
- [Separator](components/aloi-labs/separator.md)
- [Slider](components/aloi-labs/slider.md)
- [Switch](components/aloi-labs/switch.md)
- [Tabs](components/aloi-labs/tabs.md)
- [Text field](components/aloi-labs/input.md)
- [Toast](components/aloi-labs/toast.md)
- [Toggle](components/aloi-labs/toggle.md)
- [Toggle group](components/aloi-labs/toggle-group.md)
- [Toolbar](components/aloi-labs/toolbar.md)
- [Tooltip](components/aloi-labs/tooltip.md)
