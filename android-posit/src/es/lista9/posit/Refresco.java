package es.lista9.posit;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Mira la lista de vez en cuando. */
public class Refresco extends JobService {
    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            Datos.pedir(this);
            Posit.pintar(this);
            jobFinished(p, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return false;
    }
}
