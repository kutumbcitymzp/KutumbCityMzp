# Data layer

`dataProvider` (from `index.ts`) is the single entry point components use to read and write plots.

- `firebaseDataProvider`: live data, used whenever the Firebase keys are set
- `mockDataProvider`: invented sample data for local demo mode only

`subscribeToPlots` also reports a `PlotSource`. Use `hasLiveStatus(source)` before showing a sales
status: the built-in layout marks every plot Available, which is not real sales information.

`mockPlots.ts` also holds the real master-plan geometry that the built-in layout and the road network
are drawn from, despite its name. See the main README for how positions work.
