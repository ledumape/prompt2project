import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const discovery = {
  projectUnderstanding: 'A simple website helps neighbors organize a community garden.',
  knownInformation: ['The project is a community garden website.'],
  missingInformation: ['Who can edit shared garden records?'],
  questions: [{
    id: 'garden-access',
    question: 'Who should be able to edit garden records?',
    reason: 'Access rules shape the collaboration and safety model.',
    type: 'single-choice' as const,
    options: ['Any visitor', 'Garden members'],
  }],
  challenges: [
    {
      id: 'shared-edits',
      severity: 'medium' as const,
      issue: 'Shared edits could overwrite garden records.',
      reason: 'Several neighbors may update the same information.',
      suggestion: 'Require an organizer to approve changes.',
    },
    {
      id: 'workday-planning',
      severity: 'low' as const,
      issue: 'Workday scheduling could grow beyond the MVP.',
      reason: 'Calendar integrations add setup and maintenance.',
      suggestion: 'Start with a simple list of workdays.',
    },
  ],
  readyForSpec: false,
};

const projectSpec = {
  overview: {
    projectName: 'Community Garden Planner',
    summary: 'A shared planner for a neighborhood garden.',
    problem: 'Neighbors need one place to organize garden beds, workdays, and planting records.',
    solution: 'A responsive website keeps garden information and volunteer schedules together.',
    targetUser: 'Neighbors who participate in a community garden.',
    goals: ['Make garden tasks easier to coordinate.'],
  },
  product: {
    mvpFeatures: ['Register garden beds', 'List volunteer workdays'],
    outOfScope: ['Calendar integrations'],
    userStories: ['As a neighbor, I can see upcoming workdays.'],
    primaryUserFlow: ['Open the garden board', 'Review beds and workdays'],
  },
  engineering: {
    recommendedStack: ['Frontend: Next.js'],
    architecture: 'A responsive web application presents shared garden information.',
    mainComponents: ['Garden board'],
    dataModel: ['GardenBed', 'Workday'],
    apiEndpoints: [],
    integrations: [],
    decisions: ['Use a simple workday list for the MVP.'],
  },
  quality: {
    security: ['Validate user-provided text.'],
    privacy: ['Collect only data needed for garden coordination.'],
    edgeCases: ['The garden has no registered beds yet.'],
    errorScenarios: ['A workday cannot be saved.'],
    acceptanceCriteria: ['Neighbors can view garden beds and upcoming workdays.'],
  },
  execution: {
    phases: ['Build the garden board.'],
    developmentTasks: ['Implement bed and workday views.'],
    risks: [],
    openQuestions: ['Who is allowed to approve shared edits?'],
    futureImprovements: ['Add organizer notifications.'],
  },
};

const portugueseDiscovery = {
  projectUnderstanding: 'Um site compartilhado ajuda vizinhos a organizar uma horta comunitária.',
  knownInformation: ['O site reúne informações da horta e os dias de plantio.'],
  missingInformation: ['Ainda falta definir quem pode editar as informações.'],
  questions: [{
    id: 'garden-edit-access',
    question: 'Quem poderá editar as informações da horta?',
    reason: 'A regra de edição define como os vizinhos colaboram.',
    type: 'single-choice' as const,
    options: ['Qualquer pessoa', 'Membros da horta'],
  }],
  challenges: [
    {
      id: 'garden-edit-approval',
      severity: 'medium' as const,
      issue: 'Edições compartilhadas podem sobrescrever as informações da horta.',
      reason: 'Vizinhos podem alterar o mesmo registro.',
      suggestion: 'Pedir que um organizador aprove as alterações.',
    },
    {
      id: 'garden-calendar-scope',
      severity: 'low' as const,
      issue: 'Uma agenda integrada pode aumentar o escopo inicial.',
      reason: 'Integrações exigem configuração e manutenção.',
      suggestion: 'Começar com uma lista simples de tarefas.',
    },
  ],
  readyForSpec: false,
};

const portugueseSpec = {
  overview: {
    projectName: 'Horta Comunitária',
    summary: 'Site compartilhado para organizar uma horta da comunidade.',
    problem: 'Os vizinhos precisam organizar canteiros e dias de plantio.',
    solution: 'O site reúne informações da horta e a agenda comunitária.',
    targetUser: 'Vizinhos que participam da horta comunitária.',
    goals: ['Facilitar a organização das tarefas da horta.'],
  },
  product: {
    mvpFeatures: ['Registrar canteiros', 'Consultar dias de plantio'],
    outOfScope: ['Integrações com calendários'],
    userStories: ['Como vizinho, quero consultar as tarefas da horta.'],
    primaryUserFlow: ['Abrir o quadro da horta', 'Consultar canteiros e tarefas'],
  },
  engineering: {
    recommendedStack: ['Interface: Next.js'],
    architecture: 'Aplicação web responsiva para consultar e editar informações da horta.',
    mainComponents: ['Quadro da horta'],
    dataModel: ['Canteiro', 'Tarefa'],
    apiEndpoints: [],
    integrations: [],
    decisions: ['Começar com uma lista simples de tarefas.'],
  },
  quality: {
    security: ['Validar os textos enviados pelo usuário.'],
    privacy: ['Coletar apenas os dados necessários para organizar a horta.'],
    edgeCases: ['A horta ainda não possui canteiros cadastrados.'],
    errorScenarios: ['Uma tarefa não pode ser salva.'],
    acceptanceCriteria: ['Vizinhos conseguem consultar os canteiros e tarefas.'],
  },
  execution: {
    phases: ['Criar o quadro da horta.'],
    developmentTasks: ['Implementar as telas de canteiros e tarefas.'],
    risks: [],
    openQuestions: ['Quem será responsável por aprovar as edições?'],
    futureImprovements: ['Adicionar avisos para os membros da horta.'],
  },
};

async function interceptAI(page: Page, options?: {
  discoveryStatus?: number;
  discoveryResponse?: typeof discovery;
  specResponse?: typeof projectSpec;
}) {
  let receivedSpecRequest: Record<string, unknown> | null = null;
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    if (request.url().endsWith('/api/discovery')) {
      await route.fulfill({
        status: options?.discoveryStatus ?? 200,
        contentType: 'application/json',
        body: JSON.stringify(options?.discoveryStatus === 429
          ? { error: 'private provider response must not reach the UI' }
          : options?.discoveryResponse ?? discovery),
      });
      return;
    }
    if (request.url().endsWith('/api/spec')) {
      receivedSpecRequest = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(options?.specResponse ?? projectSpec) });
      return;
    }
    await route.abort();
  });
  return () => receivedSpecRequest;
}

async function expectNoHorizontalOverflow(page: Page) {
  const width = await page.evaluate(() => window.innerWidth);
  const contentWidths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(contentWidths.document).toBeLessThanOrEqual(width);
  expect(contentWidths.body).toBeLessThanOrEqual(width);
}

test('runs Idea → Discovery → Spec → Coding Prompt and persists edits across reload', async ({ page, context }) => {
  const getSpecRequest = await interceptAI(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await page.getByLabel('Project name optional').fill('Community Garden Planner');
  await page.getByLabel(/What do you want to build/).fill(
    'A simple website for neighbors to register garden beds, coordinate volunteer workdays, and track planting.',
  );
  await page.getByRole('button', { name: 'Analyze idea' }).click();

  await expect(page.getByRole('heading', { name: 'Community Garden Planner' })).toBeVisible();
  await expect(page.getByText('Known so far')).toBeVisible();
  await expect(page.getByText('Still open')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.getByRole('group', { name: /Decision for Shared edits could overwrite/ })
    .getByRole('button', { name: 'Accept suggestion' }).click();
  await page.getByRole('group', { name: /Decision for Workday scheduling/ })
    .getByRole('button', { name: 'Keep my approach' }).click();
  await expect(page.getByRole('button', { name: 'Garden members' })).toBeVisible();

  await page.getByRole('button', { name: 'Generate project spec' }).click();
  await expect(page.getByRole('heading', { name: 'Your project plan' })).toBeVisible();
  await expect(page.getByText('1 open question')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 1280, height: 900 });

  const specRequest = getSpecRequest();
  expect(specRequest?.challengeDecisions).toEqual({ 'shared-edits': 'accept', 'workday-planning': 'keep' });
  expect(specRequest?.answers).toEqual({});

  await page.getByLabel('Short description').fill('Edited E2E description for persistence.');
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('prompt2project.projects.v1')))
    .toContain('Edited E2E description for persistence.');
  await page.reload();
  await page.getByRole('button', { name: /Community Garden Planner/ }).first().click();
  await expect(page.getByLabel('Short description')).toHaveValue('Edited E2E description for persistence.');

  await page.getByRole('button', { name: 'Generate coding prompt' }).click();
  const promptPreview = page.locator('.prompt-preview');
  await expect(promptPreview).toContainText('Build Community Garden Planner');
  await page.setViewportSize({ width: 375, height: 812 });
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const displayedPrompt = await promptPreview.innerText();

  await page.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Coding prompt copied.' })).toBeVisible();
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText.replace(/\r\n/g, '\n')).toBe(displayedPrompt.replace(/\r\n/g, '\n'));

  const downloadPromise = page.waitForEvent('download');
  await page.locator('.prompt-primary-actions').getByRole('button', { name: 'Export Markdown' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('community-garden-planner-coding-prompt.md');
  const path = await download.path();
  expect(path).toBeTruthy();
  expect(await readFile(path!, 'utf8')).toBe(displayedPrompt);

  expect(pageErrors).toEqual([]);
});

test('shows a friendly 429 at mobile width without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await interceptAI(page, { discoveryStatus: 429 });
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Make your idea ready to build/ })).toBeVisible();
  await page.getByLabel(/What do you want to build/).fill('A simple community garden planner.');
  await page.getByRole('button', { name: 'Analyze idea' }).click();

  const appError = page.locator('.error-box[role="alert"]');
  await expect(appError).toContainText('The app generation limit has been reached.');
  await expect(appError).not.toContainText('private provider response');
  await expect(page.getByRole('button', { name: 'Analyze idea' })).toBeEnabled();

  const layout = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  expect(layout.documentWidth).toBeLessThanOrEqual(375);
  expect(layout.bodyWidth).toBeLessThanOrEqual(375);
  expect(await page.getByRole('button', { name: 'Analyze idea' }).isVisible()).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('runs the Portuguese workflow, copy, Markdown export, and mobile layout', async ({ page, context }) => {
  const getSpecRequest = await interceptAI(page, { discoveryResponse: portugueseDiscovery, specResponse: portugueseSpec });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Switch language to Portuguese' }).click();
  await page.getByLabel('Nome do projeto').fill('Horta Comunitária');
  await page.getByLabel(/O que você quer criar/).fill(
    'Quero um site para vizinhos organizarem uma horta comunitária, registrarem canteiros e combinarem dias de plantio.',
  );
  await page.getByRole('button', { name: 'Analisar ideia' }).click();

  await expect(page.getByRole('heading', { name: 'Entenda o plano' })).toBeVisible();
  await expect(page.getByText('Já sabemos')).toBeVisible();
  await expect(page.getByText('Pontos em aberto')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await expectNoHorizontalOverflow(page);
  await page.getByRole('group', { name: /Decisão sobre Edições compartilhadas/ })
    .getByRole('button', { name: 'Aceitar sugestão' }).click();
  await page.getByRole('group', { name: /Decisão sobre Uma agenda integrada/ })
    .getByRole('button', { name: 'Manter minha abordagem' }).click();

  await page.getByRole('button', { name: 'Gerar especificação do projeto' }).click();
  await expect(page.getByRole('heading', { name: 'Plano do projeto' })).toBeVisible();
  await expect(page.getByLabel('Descrição curta')).toHaveValue(portugueseSpec.overview.summary);
  expect(getSpecRequest()?.challengeDecisions).toEqual({ 'garden-edit-approval': 'accept', 'garden-calendar-scope': 'keep' });
  await page.getByLabel('Descrição curta').fill('Descrição editada para validar a persistência.');
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('prompt2project.projects.v1')))
    .toContain('Descrição editada para validar a persistência.');
  await page.reload();
  await page.getByRole('button', { name: /Horta Comunitária/ }).first().click();
  await expect(page.getByLabel('Descrição curta')).toHaveValue('Descrição editada para validar a persistência.');
  await page.getByRole('button', { name: 'Gerar prompt do agente' }).click();

  const promptPreview = page.locator('.prompt-preview');
  await expect(promptPreview).toContainText('# Desenvolva Horta Comunitária');
  await expect(promptPreview).toContainText('## Objetivo');
  await expect(promptPreview).toContainText('## Requisitos de teste');
  await expectNoHorizontalOverflow(page);
  const displayedPrompt = await promptPreview.innerText();

  await page.getByRole('button', { name: 'Copiar prompt' }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Prompt do agente copiado.' })).toBeVisible();
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText.replace(/\r\n/g, '\n')).toBe(displayedPrompt.replace(/\r\n/g, '\n'));

  const downloadPromise = page.waitForEvent('download');
  await page.locator('.prompt-primary-actions').getByRole('button', { name: 'Exportar Markdown' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('horta-comunitaria-prompt-de-codigo.md');
  const path = await download.path();
  expect(path).toBeTruthy();
  expect(await readFile(path!, 'utf8')).toBe(displayedPrompt);
  expect(pageErrors).toEqual([]);
});
