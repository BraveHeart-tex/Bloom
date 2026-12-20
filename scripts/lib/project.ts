import type { Runner } from "./runner.ts";

const owner = "BraveHeart-tex";
export const repo = `${owner}/Bloom`;
const projectNumber = 6;

/** The Bloom Project Status options recipes set. Field and option IDs are looked up by name. */
type Status = "In Progress" | "In Review";

interface Project {
  id: string;
  title: string;
  status: { id: string; options: { id: string; name: string }[] } | null;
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

function readProject(runner: Runner): Project {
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

function ensureProjectIssue(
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

const SCOPE_HINT =
  "Run `gh auth refresh -s project` to grant the project scope.";

/** Sets a Bloom issue's Project Status, adding the issue to the Project first when missing. */
export function setStatus(runner: Runner, number: number, name: Status) {
  try {
    writeStatus(runner, number, name);
  } catch (error) {
    if (error instanceof Error && /scope/i.test(error.message)) {
      throw new Error(`${error.message}\n${SCOPE_HINT}`, { cause: error });
    }
    throw error;
  }
}

function writeStatus(runner: Runner, number: number, name: Status) {
  const project = readProject(runner);
  const option = project.status?.options.find((o) => o.name === name);
  if (!project.status || !option)
    throw new Error(`Bloom Project has no Status option named ${name}.`);
  const item = ensureProjectIssue(runner, project, number);
  runner.text("gh", [
    ...["project", "item-edit", "--id", item.id, "--project-id", project.id],
    ...[
      "--field-id",
      project.status.id,
      "--single-select-option-id",
      option.id,
    ],
  ]);
}
