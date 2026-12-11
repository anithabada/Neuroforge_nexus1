package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /** A notification is visible only while the recipient can still access its project. */
    String VISIBLE = "n.recipient.id = :uid and (:admin = true or n.projectId is null "
            + "or n.projectId in (select p.id from Project p where p.manager.id = :uid) "
            + "or n.projectId in (select m.project.id from ProjectMember m where m.user.id = :uid))";

    @Query("select n from Notification n where " + VISIBLE + " and (:unreadOnly = false or n.seen = false)")
    Page<Notification> findVisible(@Param("uid") Long uid, @Param("admin") boolean admin,
                                   @Param("unreadOnly") boolean unreadOnly, Pageable pageable);

    @Query("select count(n) from Notification n where " + VISIBLE + " and n.seen = false")
    long countUnread(@Param("uid") Long uid, @Param("admin") boolean admin);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Notification n set n.seen = true where n.recipient.id = :uid and n.seen = false")
    int markAllSeen(@Param("uid") Long uid);

    boolean existsByRecipientIdAndSourceEventId(Long recipientId, String sourceEventId);

    void deleteByProjectId(Long projectId);
}
