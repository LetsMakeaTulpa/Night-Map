const repos = [
 'EqualStreetNames/equalstreetnames-sanfrancisco','zaveta/Airbnb-Analysis-San-Francisco','ireneliu521/Crime-Data-from-San-Francisco_Case_R','willfolsom/SFCrimeData','majacaci00/geospatial_analysis','mpkocher/sf-film-locations','fintech-lex/housing-rental-analysis','Ayamxander/Other_counties_salary_vs_SF','mwbarnesy/sf-graffiti','kavwad/transit_times','59023g/transit-api','angezanetti/NextBusApp','Kell-Stack/Where-Was-That-Filmed','elizabethsiegle/muni_call_email_representatives_chatbot','elizabethsiegle/stern-grove-book-python','shuanghao0808/Mobile-Food-in-SF','andrewhuang36/Analysis-of-Mobile-Food-in-SF','andrewhuang36/Analysis-of-Police-Incidents-in-SF-2017','usfca-economics/MS_Econ'
];
for (const r of repos) {
  let out = '';
  for (const name of ['README.md','readme.md','README.rst','README.txt']) {
    const res = await fetch(`https://raw.githubusercontent.com/${r}/HEAD/${name}`);
    if (res.ok) { out = (await res.text()).replace(/\s+/g, ' ').slice(0, 420); break; }
  }
  console.log(`\n### ${r}\n${out || '[no README]'}`);
}
