import { geocodeAddress } from "@/data/geocode";
import { getProjectHref, getProjects } from "@/data/projects";
import ProjectMapView from "./ProjectMapView";
import type { ProjectMapPoint } from "./types";
import styles from "./ProjectMap.module.css";

export default async function ProjectMap() {
  const projects = await getProjects();
  const points = (
    await Promise.all(
      projects.map(async (project): Promise<ProjectMapPoint | null> => {
        if (!project.location) return null;
        const coordinates = await geocodeAddress(project.location);

        return coordinates
          ? {
              id: project.id,
              title: project.title,
              location: project.location,
              href: getProjectHref(project.id),
              lat: coordinates.lat,
              lon: coordinates.lon,
            }
          : null;
      }),
    )
  ).filter((point) => point !== null);

  if (points.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="project-map-title">
      <header className={styles.header}>
        <h2 id="project-map-title">Her har vi jobbet</h2>
        <p>
          Hold over en adresse for å finne den på kartet, og klikk for å se
          prosjektet.
        </p>
      </header>
      <ProjectMapView points={points} />
    </section>
  );
}
