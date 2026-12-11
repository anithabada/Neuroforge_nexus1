package com.neuroforge.nexus.service;

import com.neuroforge.nexus.entity.Task;
import com.neuroforge.nexus.entity.TaskStatus;

import java.util.List;

/** Counts and story points for a set of tasks. Progress and velocity are always calculated from real task rows. */
public record SprintStats(int total, int todo, int inProgress, int done, int totalPoints, int donePoints) {

    public static SprintStats of(List<Task> tasks) {
        int todo = 0, inProgress = 0, done = 0, points = 0, donePoints = 0;
        for (Task t : tasks) {
            points += t.getStoryPoints();
            switch (t.getStatus()) {
                case TODO -> todo++;
                case IN_PROGRESS -> inProgress++;
                case DONE -> {
                    done++;
                    donePoints += t.getStoryPoints();
                }
            }
        }
        return new SprintStats(tasks.size(), todo, inProgress, done, points, donePoints);
    }

    /** Completed tasks / total tasks x 100. A sprint with no tasks is 0%, never a division by zero. */
    public int progressPercent() {
        return total == 0 ? 0 : (int) Math.round(done * 100.0 / total);
    }

    public int pending() {
        return todo + inProgress;
    }
}
