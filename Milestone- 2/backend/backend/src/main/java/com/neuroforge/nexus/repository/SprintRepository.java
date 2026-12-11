package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.Sprint;
import com.neuroforge.nexus.entity.SprintStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SprintRepository extends JpaRepository<Sprint, Long> {

    /** Admin sees all projects; others see projects they manage or belong to. projectId = 0 means "all". */
    String ACCESS = "(:admin = true or s.project.manager.id = :uid "
            + "or s.project.id in (select m.project.id from ProjectMember m where m.user.id = :uid))";

    @Query("select s from Sprint s where " + ACCESS
            + " and (:projectId = 0L or s.project.id = :projectId)"
            + " and (:filter = false or s.status = :status)")
    Page<Sprint> search(@Param("admin") boolean admin, @Param("uid") Long uid, @Param("projectId") Long projectId,
                        @Param("filter") boolean filter, @Param("status") SprintStatus status, Pageable pageable);

    boolean existsByProjectIdAndStatus(Long projectId, SprintStatus status);

    List<Sprint> findByProjectIdAndStatusOrderByEndDateAsc(Long projectId, SprintStatus status);

    List<Sprint> findByProjectId(Long projectId);

    void deleteByProjectId(Long projectId);
}
