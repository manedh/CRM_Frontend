import { ArrowUpRight } from "lucide-react";

export default function ProjectCard({ project, onView }) {
  return (
    <button type="button" className={`project-card project-card-button project-card-${project.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} onClick={onView} aria-label={`View ${project.title}`}>
      <img src={project.image} alt={project.title} />

      <div className="project-card-overlay" />

      <div className="project-card-type">
        {project.type}
      </div>

      <div className="project-card-content">
        <h3>{project.title}</h3>

        <div className="project-card-link">
          {project.id === "pradhikaran-residential-commercial" ? "Register interest" : "View project"}
          <span>
            <ArrowUpRight size={15} />
          </span>
        </div>
      </div>
    </button>
  );
}
