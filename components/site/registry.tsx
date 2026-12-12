/**
 * Template id -> component.
 *
 * Kept apart from lib/site/templates.ts so that the dashboard's picker can
 * import the LIST (names, blurbs, swatches) into a client bundle without
 * pulling ten full page layouts along with it. This module is only ever
 * imported by a server component.
 */
import type { TemplateId } from '@/lib/site/templates';
import type { TemplateProps } from './kit';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import '@fontsource/cormorant-garamond/latin-400.css';
import './website.css';
import { AzureTemplate } from './azure';
import { BasilTemplate } from './basil';
import { CocoaTemplate } from './cocoa';
import { EmberTemplate } from './ember';
import { HanamiTemplate } from './hanami';
import { LumenTemplate } from './lumen';
import { NeonTemplate } from './neon';
import { NoirTemplate } from './noir';
import { SaffronTemplate } from './saffron';
import { TerraTemplate } from './terra';

const COMPONENTS: Record<TemplateId, (props: TemplateProps) => React.ReactElement> = {
  ember: EmberTemplate,
  saffron: SaffronTemplate,
  noir: NoirTemplate,
  basil: BasilTemplate,
  hanami: HanamiTemplate,
  cocoa: CocoaTemplate,
  neon: NeonTemplate,
  azure: AzureTemplate,
  terra: TerraTemplate,
  lumen: LumenTemplate,
};

/** Render one template. The id has already been validated by templateId(). */
export function SiteTemplate({ view }: TemplateProps) {
  const Component = COMPONENTS[view.template];
  return (
    <div data-site-template={view.template}>
      <a className="website-skip" href="#site-content">Skip to content</a>
      <Component view={view} />
    </div>
  );
}
