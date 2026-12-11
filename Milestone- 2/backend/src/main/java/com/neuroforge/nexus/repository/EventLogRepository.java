package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.EventLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EventLogRepository extends JpaRepository<EventLog, Long> {
    boolean existsByEventId(String eventId);

    long countByEventId(String eventId);

    /** Admin: all events. Project Manager: events of projects they manage. */
    @Query("select e from EventLog e where (:admin = true or e.projectId in (select p.id from Project p where p.manager.id = :uid))"
            + " and (:projectId = 0L or e.projectId = :projectId)")
    Page<EventLog> search(@Param("admin") boolean admin, @Param("uid") Long uid,
                          @Param("projectId") Long projectId, Pageable pageable);
}
