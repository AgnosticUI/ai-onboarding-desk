export interface A2uiComponentDef {
  id: string;
  component: string;
  [key: string]: unknown;
}

export interface PersonaSurfaceSpec {
  surfaceId: string;
  components: A2uiComponentDef[];
  initialDataModel: Record<string, unknown>;
}

export function buildFteSurfaceSpec(customPrompt?: string): PersonaSurfaceSpec {
  const prompt = customPrompt?.trim() ?? '';
  const isLinux = /\b(linux|ubuntu)\b/i.test(prompt);
  const isWindows = /\bwindows\b/i.test(prompt);
  const hardwareOs = isLinux
    ? 'linux-ubuntu'
    : isWindows
      ? 'windows-11'
      : 'macos-arm64';

  const isExecutive = /\b(executive|family)\b/i.test(prompt);
  const isGlobal = /\b(international|global|eor)\b/i.test(prompt);
  const benefitsTier = isExecutive
    ? 'family-premier'
    : isGlobal
      ? 'global-eor'
      : 'standard-plus';

  const provisionGithub = !/\bno\s+github\b/i.test(prompt);
  const provisionSlack = !/\bno\s+slack\b/i.test(prompt);

  const rootChildren = ['fte_header', 'fte_prompt_note'];
  const extraComponents: A2uiComponentDef[] = [];

  if (prompt) {
    rootChildren.push('fte_prompt_alert');
    extraComponents.push(
      {
        id: 'fte_prompt_alert',
        component: 'AgAlert',
        variant: 'info',
        borderedLeft: true,
        rounded: true,
        children: ['fte_prompt_alert_text'],
      },
      {
        id: 'fte_prompt_alert_text',
        component: 'AgText',
        text: `Tailored for prompt: pre-selected ${hardwareOs} workstation and ${benefitsTier} benefits tier.`,
        el: 'span',
      }
    );
  }

  rootChildren.push('fte_form_stack', 'fte_timeline', 'fte_submit_btn');

  return {
    surfaceId: 'onboarding_fte_surface',
    initialDataModel: {
      fullName: '',
      workEmail: '',
      hardwareOs,
      benefitsTier,
      provisionGithub,
      provisionSlack,
      securityAccepted: false,
    },
    components: [
      {
        id: 'root',
        component: 'AgCard',
        shadow: true,
        stacked: true,
        children: rootChildren,
      },
      {
        id: 'fte_header',
        component: 'AgText',
        text: 'Full-Time Employee · Day-1 Onboarding',
        el: 'h2',
      },
      {
        id: 'fte_prompt_note',
        component: 'AgText',
        text: prompt || 'Configure workstation, payroll tier, and core engineering accounts.',
        el: 'p',
      },
      ...extraComponents,
      {
        id: 'fte_form_stack',
        component: 'AgFieldset',
        legend: 'Day-1 Provisioning & Elections',
        children: [
          'fte_full_name',
          'fte_work_email',
          'fte_hardware_os',
          'fte_benefits_tier',
          'fte_github_toggle',
          'fte_slack_toggle',
          'fte_security_checkbox',
        ],
      },
      {
        id: 'fte_full_name',
        component: 'AgInput',
        label: 'Full Legal Name',
        name: 'fullName',
        placeholder: 'Ada Lovelace',
        rounded: true,
        required: true,
        value: { '@path': '/fullName' },
      },
      {
        id: 'fte_work_email',
        component: 'AgInput',
        label: 'Corporate Email',
        name: 'workEmail',
        type: 'email',
        placeholder: 'ada@acme.io',
        rounded: true,
        required: true,
        value: { '@path': '/workEmail' },
      },
      {
        id: 'fte_hardware_os',
        component: 'AgSelectionButtonGroup',
        type: 'radio',
        legend: 'Workstation OS',
        name: 'hardwareOs',
        shape: 'rounded',
        required: true,
        value: { '@path': '/hardwareOs' },
        options: [
          { label: 'macOS (Apple Silicon M4 Pro)', value: 'macos-arm64' },
          { label: 'Ubuntu Linux (ThinkPad P1)', value: 'linux-ubuntu' },
          { label: 'Windows 11 Enterprise', value: 'windows-11' },
        ],
      },
      {
        id: 'fte_benefits_tier',
        component: 'AgCombobox',
        label: 'Payroll & Benefits Tier',
        required: true,
        value: { '@path': '/benefitsTier' },
        options: [
          { label: 'Standard Plus (Medical + 401k Match)', value: 'standard-plus' },
          { label: 'Executive Family Coverage', value: 'family-premier' },
          { label: 'International EOR Stipend', value: 'global-eor' },
        ],
      },
      {
        id: 'fte_github_toggle',
        component: 'AgToggle',
        label: 'Provision GitHub Enterprise Organization Seat',
        name: 'provisionGithub',
        checked: { '@path': '/provisionGithub' },
      },
      {
        id: 'fte_slack_toggle',
        component: 'AgToggle',
        label: 'Auto-join #engineering and #day1-cohort in Slack',
        name: 'provisionSlack',
        checked: { '@path': '/provisionSlack' },
      },
      {
        id: 'fte_security_checkbox',
        component: 'AgCheckbox',
        labelText: 'I acknowledge the Information Security & Acceptable Use Policy',
        name: 'securityAccepted',
        required: true,
        checked: { '@path': '/securityAccepted' },
      },
      {
        id: 'fte_timeline',
        component: 'AgTimeline',
        items: [
          { start: 'Day 1 · 09:00', end: 'SSO & Hardware Activation' },
          { start: 'Day 1 · 11:00', end: 'Security & Compliance Briefing' },
          { start: 'Day 2 · 10:00', end: 'Engineering Architecture Walkthrough' },
        ],
      },
            {
        id: 'fte_submit_btn',
        component: 'AgButton',
        label: 'Submit FTE Onboarding',
        variant: 'primary',
        shape: 'rounded',
        disabled: {
          '@call': 'not',
          args: { value: { '@path': '/securityAccepted' } },
        },
        action: {
          event: {
            name: 'submit_onboarding',
            context: { personaId: 'fte' },
          },
        },
      },
    ],
  };
}
