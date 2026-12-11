package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.Issue;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IssueRepository extends JpaRepository<Issue, Long> {

    String ACCESS = "(:admin = true or i.project.manager.id = :uid "
            + "or i.project.id in (select m.project.id from ProjectMember m where m.user.id = :uid))";

    @Query("select i from Issue i where " + ACCESS
            + " and (:projectId = 0L or i.project.id = :projectId)"
            + " and (lower(i.title) like lower(concat('%', :q, '%')) or lower(i.description) like lower(concat('%', :q, '%')))")
    Page<Issue> search(@Param("admin") boolean admin, @Param("uid") Long uid, @Param("projectId") Long projectId,
                       @Param("q") String q, Pageable pageable);

    void deleteByProjectId(Long projectId);
}
