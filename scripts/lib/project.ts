import type { Runner } from "./runner.ts";

const owner = "BraveHeart-tex";
export const repo = `${owner}/Bloom`;
const projectNumber = 6;

/** The Bloom Project Status options. Field and option IDs are looked up by name. */
export const statuses = [
  "Backlog",
  "To Do",
  "In Progress",
  "In Review",
  "Done",
  "Canceled",
] as const;
export type Status = (typeof statuses)[number];

export const priorities = ["Urgent", "High", "Medium", "Low"] as const;
export type Priority = (typeof priorities)[number];

/** The triage state labels; an issue carries exactly one. See docs/agents/triage-labels.md. */
export const triageStates = [
  "needs-triage",
  "needs-info",
  "ready-for-agent",
  "ready-for-human",
  "wontfix",
] as const;
export type TriageState = (typeof triageStates)[number];

/** The Status that keeps step with a triage state label. */
export const statusFor = (state: TriageState): Status =>
  state === "wontfix"
    ? "Canceled"
    : state.startsWith("ready-for-")
      ? "To Do"
      : "Backlog";

interface SingleSelect {
  id: string;
  options: { id: string; name: string }[];
}

export interface Project {
  id: string;
  title: string;
  status: SingleSelect | null;
  priority: SingleSelect | null;
}

interface ProjectItem {
  id: string;
  content: { number: number; repository: { nameWithOwner: string } } | null;
}

function graphql(
  runner: Runner,
  query: string,
  variables: Record<string, string | number>,
) {
  const args = Object.entries(variables).flatMap(([name, value]) => [
    "-F",
    `${name}=${String(value)}`,
  ]);
  const raw = runner.text("gh", [
    "api",
    "graphql",
    "-f",
    `query=${query}`,
    ...args,
  ]);
  return (JSON.parse(raw) as { data: unknown }).data;
}

export function readProject(runner: Runner): Project {
  const { user } = graphql(
    runner,
    `
      query BloomProject($owner: String!, $number: Int!) {
        user(login: $owner) {
          projectV2(number: $number) {
            id
            title
            status: field(name: "Status") {
              ... on ProjectV2SingleSelectField {
                id
                options {
                  id
                  name
                }
              }
            }
            priority: field(name: "Priority") {
              ... on ProjectV2SingleSelectField {
                id
                options {
                  id
                  name
                }
              }
            }
          }
        }
      }
    `,
    { owner, number: projectNumber },
  ) as { user: { projectV2: Project | null } | null };
  const project = user?.projectV2;
  if (project?.title !== "Bloom")
    throw new Error(
      `Bloom Project ${String(projectNumber)} not found for ${owner}.`,
    );
  return project;
}

function findProjectIssue(runner: Runner, project: Project, number: number) {
  let after: string | undefined;
  do {
    const { node } = graphql(
      runner,
      `
        query BloomProjectIssue(
          $project: ID!
          $filter: String!
          $after: String
        ) {
          node(id: $project) {
            ... on ProjectV2 {
              items(
                first: 20
                after: $after
                query: $filter
                archivedStates: [ARCHIVED, NOT_ARCHIVED]
              ) {
                pageInfo {
                  hasNextPage
                  endCursor
                }
                nodes {
                  id
                  content {
                    ... on Issue {
                      number
                      repository {
                        nameWithOwner
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `,
      {
        project: project.id,
        filter: `#${String(number)}`,
        ...(after ? { after } : {}),
      },
    ) as {
      node: {
        items: {
          pageInfo: { hasNextPage: boolean; endCursor: string | null };
          nodes: ProjectItem[];
        };
      };
    };
    const { nodes, pageInfo } = node.items;
    const item = nodes.find(
      ({ content }) =>
        content?.number === number && content.repository.nameWithOwner === repo,
    );
    if (item) return item;
    after = pageInfo.hasNextPage
      ? (pageInfo.endCursor ?? undefined)
      : undefined;
  } while (after);
  return undefined;
}

export function ensureProjectIssue(
  runner: Runner,
  project: Project,
  number: number,
): { id: string } {
  const existing = findProjectIssue(runner, project, number);
  if (existing) return existing;
  const url = `https://github.com/${repo}/issues/${String(number)}`;
  const added = runner.text("gh", [
    ...["project", "item-add", String(projectNumber), "--owner", owner],
    ...["--url", url, "--format", "json"],
  ]);
  return JSON.parse(added) as { id: string };
}

/** The option of a Project single-select field named `value`, or an actionable Error. */
export function option(
  project: Project,
  field: "status" | "priority",
  value: string,
) {
  const found = project[field]?.options.find((o) => o.name === value);
  const name = field === "status" ? "Status" : "Priority";
  if (!project[field] || !found)
    throw new Error(`Bloom Project has no ${name} option named ${value}.`);
  return { field: project[field].id, option: found.id };
}

/** A Project item's Status and Priority names, null when unset. */
export function readItemFields(runner: Runner, project: Project, id: string) {
  const { node } = graphql(
    runner,
    `
      query BloomProjectItem($id: ID!) {
        node(id: $id) {
          ... on ProjectV2Item {
            project {
              id
            }
            status: fieldValueByName(name: "Status") {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
              }
            }
            priority: fieldValueByName(name: "Priority") {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
              }
            }
          }
        }
      }
    `,
    { id },
  ) as {
    node: {
      project: { id: string } | null;
      status: { name?: string } | null;
      priority: { name?: string } | null;
    } | null;
  };
  if (node?.project?.id !== project.id)
    throw new Error(`Project item ${id} is not on the Bloom Project.`);
  return {
    status: node.status?.name ?? null,
    priority: node.priority?.name ?? null,
  };
}

/** Sets one single-select field of a Project item. */
export function editField(
  runner: Runner,
  project: Project,
  item: string,
  selection: { field: string; option: string },
) {
  runner.text("gh", [
    ...["project", "item-edit", "--id", item, "--project-id", project.id],
    ...["--field-id", selection.field],
    ...["--single-select-option-id", selection.option],
  ]);
}

const SCOPE_HINT =
  "Run `gh auth refresh -s project` to grant the project scope.";

/** `error` with the project scope refresh hint added when GitHub refused for a missing scope. */
export function withScopeHint(error: unknown) {
  if (error instanceof Error && /scope/i.test(error.message))
    return new Error(`${error.message}\n${SCOPE_HINT}`, { cause: error });
  return error;
}

/** Sets a Bloom issue's Project Status, adding the issue to the Project first when missing. */
export function setStatus(runner: Runner, number: number, name: Status) {
  try {
    const project = readProject(runner);
    const selection = option(project, "status", name);
    const item = ensureProjectIssue(runner, project, number);
    editField(runner, project, item.id, selection);
  } catch (error) {
    throw withScopeHint(error);
  }
}
