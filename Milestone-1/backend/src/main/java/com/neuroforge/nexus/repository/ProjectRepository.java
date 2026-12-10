package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.Project;
import com.neuroforge.nexus.entity.ProjectStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    String FILTER = "(lower(p.projectName) like lower(concat('%', :q, '%')) "
            + "or lower(p.description) like lower(concat('%', :q, '%')) "
            + "or lower(coalesce(p.technologyStack, '')) like lower(concat('%', :q, '%'))) "
            + "and (:filter = false or p.status = :status)";

    @Query("select p from Project p where " + FILTER)
    Page<Project> searchAll(@Param("q") String q, @Param("filter") boolean filter,
                            @Param("status") ProjectStatus status, Pageable pageable);

    @Query("select p from Project p where p.manager.id = :uid and " + FILTER)
    Page<Project> searchManaged(@Param("uid") Long uid, @Param("q") String q, @Param("filter") boolean filter,
                                @Param("status") ProjectStatus status, Pageable pageable);

    @Query("select p from Project p where p.id in (select m.project.id from ProjectMember m where m.user.id = :uid) and " + FILTER)
    Page<Project> searchAssigned(@Param("uid") Long uid, @Param("q") String q, @Param("filter") boolean filter,
                                 @Param("status") ProjectStatus status, Pageable pageable);

    long countByStatus(ProjectStatus status);

    long countByManagerId(Long managerId);
}
