import { type SiteMenuOptions } from "./menu.js";
export interface SiteMenuProps extends SiteMenuOptions {
    /** Interface locale such as "zh-CN"; the menu is in English, Russian or Chinese. */
    locale?: string;
    /** The burger replaces the links up to this viewport width in px. Default 960, as on the site. */
    mobileBelow?: number;
    /**
     * Whether the site's own pages (Deals, Staking…) open in a new tab. Default true: an interface keeps
     * its state. The site itself passes false. Links that leave cp0x.com always open in a new tab.
     */
    newTab?: boolean;
    /** Id of the header link to mark as the current page. */
    current?: string;
}
export declare function SiteMenu({ locale, origin, iconBase, mobileBelow, newTab, current }: SiteMenuProps): import("react").JSX.Element;
